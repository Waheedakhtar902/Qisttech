import { Router, type Router as ExpressRouter } from "express";
import {
  adminProductEditSchema,
  adminProductQuerySchema,
  rejectProductSchema,
  type AdminProduct,
  type AdminProductListItem,
  type ApiSuccess,
} from "@qisttech/shared";
import type { Prisma } from "../../generated/prisma/client.js";
import { invalidateCatalog } from "../../lib/catalog-cache.js";
import { HttpError } from "../../lib/http-error.js";
import { notify } from "../../lib/notify.js";
import { getPrisma } from "../../lib/prisma.js";
import { keyBelongsToFolder } from "../../lib/public-storage.js";
import { authOf } from "../../middleware/auth.js";
import { body } from "../../middleware/validate.js";
import { diffProduct, toAdminListItem, toAdminProduct } from "./product.service.js";

/** /v1/admin/products — mounted behind requireAuth + requireRole("admin"). */
export const adminProductsRouter: ExpressRouter = Router();

const ok = <T>(data: T): ApiSuccess<T> => ({ ok: true, data });

const withPartner = { partner: { select: { id: true, businessName: true, status: true, userId: true } } } as const;

async function loadProduct(id: string) {
  const product = await getPrisma().product.findFirst({
    where: { id, deletedAt: null },
    include: {
      ...withPartner,
      edits: { orderBy: { createdAt: "desc" }, include: { admin: { select: { fullName: true } } } },
    },
  });
  if (!product) throw new HttpError(404, "not_found", "Product not found");
  return product;
}

const fmt = (n: number) => `Rs. ${n.toLocaleString("en-PK")}`;

// GET /v1/admin/products?status=pending — pending ones oldest first (a queue), others newest first
adminProductsRouter.get("/", async (req, res) => {
  const { status } = adminProductQuerySchema.parse(req.query);
  const products = await getPrisma().product.findMany({
    where: { deletedAt: null, ...(status ? { approvalStatus: status } : {}) },
    orderBy: { updatedAt: status === "pending" ? "asc" : "desc" },
    include: withPartner,
    take: 500,
  });
  res.json(ok<AdminProductListItem[]>(products.map(toAdminListItem)));
});

// GET /v1/admin/products/:id
adminProductsRouter.get("/:id", async (req, res) => {
  res.json(ok<AdminProduct>(toAdminProduct(await loadProduct(req.params.id))));
});

// PUT /v1/admin/products/:id/approve (FR-65)
adminProductsRouter.put("/:id/approve", async (req, res) => {
  const product = await loadProduct(req.params.id);
  if (product.approvalStatus !== "pending") {
    throw new HttpError(409, "not_pending", "Only products waiting for review can be approved");
  }
  await getPrisma().product.update({
    where: { id: product.id },
    data: { approvalStatus: "approved", rejectionReason: null, approvedBy: authOf(req).userId, approvedAt: new Date() },
  });
  await invalidateCatalog();
  await notify({
    userId: product.partner.userId,
    type: "product_approved",
    title: `Approved: ${product.name}`,
    message: `"${product.name}" is approved${product.availability === "in_stock" ? " and now live in the QistTech catalog" : ". Mark it in stock to show it in the catalog"}.`,
    channels: ["email", "in_app"],
  });
  res.json(ok(toAdminProduct(await loadProduct(product.id))));
});

// PUT /v1/admin/products/:id/reject — also takes a live product down
adminProductsRouter.put("/:id/reject", async (req, res) => {
  const { reason } = body(req, rejectProductSchema);
  const product = await loadProduct(req.params.id);
  if (product.approvalStatus === "rejected") throw new HttpError(409, "already_rejected", "This product is already rejected");
  await getPrisma().product.update({
    where: { id: product.id },
    data: { approvalStatus: "rejected", rejectionReason: reason },
  });
  await invalidateCatalog();
  await notify({
    userId: product.partner.userId,
    type: "product_rejected",
    title: `Changes needed: ${product.name}`,
    message: `"${product.name}" was not approved: ${reason} Edit the product in the partner portal to submit it again.`,
    channels: ["email", "in_app"],
  });
  res.json(ok(toAdminProduct(await loadProduct(product.id))));
});

// PUT /v1/admin/products/:id — edit any field; logged in product_edits; partner notified (FR-87, BR-20)
adminProductsRouter.put("/:id", async (req, res) => {
  const { reason, ...fields } = body(req, adminProductEditSchema);
  const product = await loadProduct(req.params.id);
  if (fields.images && !fields.images.every((key) => keyBelongsToFolder(key, product.partnerId))) {
    throw new HttpError(400, "invalid_images", "Photos must be ones already uploaded for this partner", { field: "images" });
  }

  const changes = diffProduct(product, fields);
  if (Object.keys(changes).length === 0) throw new HttpError(400, "no_changes", "Nothing changed");

  const prisma = getPrisma();
  const data = Object.fromEntries(Object.keys(changes).map((f) => [f, fields[f as keyof typeof fields]]));
  await prisma.$transaction([
    prisma.product.update({ where: { id: product.id }, data }),
    prisma.productEdit.create({
      data: {
        productId: product.id,
        editedBy: authOf(req).userId,
        changes: changes as Prisma.InputJsonValue,
        reason,
      },
    }),
  ]);
  await invalidateCatalog();

  const summary = Object.entries(changes)
    .map(([f, c]) => (f === "price" ? `price ${fmt(c.from as number)} → ${fmt(c.to as number)}` : f))
    .join(", ");
  await notify({
    userId: product.partner.userId,
    type: "product_edited_by_admin",
    title: `QistTech updated ${product.name}`,
    message: `QistTech changed ${summary} on "${product.name}". Reason: ${reason}`,
    channels: ["email", "in_app"],
  });
  res.json(ok(toAdminProduct(await loadProduct(product.id))));
});
