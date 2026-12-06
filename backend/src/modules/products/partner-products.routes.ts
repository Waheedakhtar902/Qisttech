import { Router, type Request, type RequestHandler, type Router as ExpressRouter } from "express";
import {
  MAX_PRODUCT_IMAGE_BYTES,
  availabilitySchema,
  productInputSchema,
  type ApiSuccess,
  type ManagedProduct,
  type PartnerStats,
} from "@qisttech/shared";
import { invalidateCatalog } from "../../lib/catalog-cache.js";
import { HttpError } from "../../lib/http-error.js";
import { getPrisma } from "../../lib/prisma.js";
import { getPublicStorage, keyBelongsToFolder } from "../../lib/public-storage.js";
import { authOf } from "../../middleware/auth.js";
import { imageUpload } from "../../middleware/upload.js";
import { body } from "../../middleware/validate.js";
import { partnerOrdersRouter } from "../orders/partner-orders.routes.js";
import { REVIEWED_FIELDS, diffProduct, toManagedProduct } from "./product.service.js";

/** /v1/partner — mounted behind requireAuth + requireRole("partner"). Every query is scoped to the partner (BR-14). */
export const partnerRouter: ExpressRouter = Router();

const ok = <T>(data: T): ApiSuccess<T> => ({ ok: true, data });

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Set for partner routes: the signed-in partner's partners.id. */
      partnerId?: string;
    }
  }
}

/** Loads the partner record for the signed-in user; suspended partners are locked out. */
const loadPartner: RequestHandler = async (req, _res, next) => {
  const partner = await getPrisma().partner.findUnique({ where: { userId: authOf(req).userId } });
  if (!partner) throw new HttpError(403, "forbidden", "No partner account is linked to this user");
  if (partner.status !== "active") throw new HttpError(403, "account_suspended", "This partner account is not active");
  req.partnerId = partner.id;
  next();
};
partnerRouter.use(loadPartner);
partnerRouter.use("/orders", partnerOrdersRouter);

const partnerIdOf = (req: Request) => req.partnerId!;

async function ownProduct(req: Request) {
  const product = await getPrisma().product.findFirst({
    where: { id: String(req.params.id), partnerId: partnerIdOf(req), deletedAt: null },
  });
  if (!product) throw new HttpError(404, "not_found", "Product not found");
  return product;
}

function assertOwnImages(images: string[], partnerId: string) {
  if (!images.every((key) => keyBelongsToFolder(key, partnerId))) {
    throw new HttpError(400, "invalid_images", "Upload photos with the photo uploader before saving", { field: "images" });
  }
}

// GET /v1/partner/stats
partnerRouter.get("/stats", async (req, res) => {
  const where = { partnerId: partnerIdOf(req), deletedAt: null };
  const prisma = getPrisma();
  const [live, pendingApproval, rejected, outOfStock, ordersToPrepare] = await Promise.all([
    prisma.product.count({ where: { ...where, approvalStatus: "approved", availability: "in_stock" } }),
    prisma.product.count({ where: { ...where, approvalStatus: "pending" } }),
    prisma.product.count({ where: { ...where, approvalStatus: "rejected" } }),
    prisma.product.count({ where: { ...where, availability: "out_of_stock" } }),
    prisma.order.count({ where: { partnerId: partnerIdOf(req), status: { in: ["confirmed", "preparing"] } } }),
  ]);
  res.json(ok<PartnerStats>({ live, pendingApproval, rejected, outOfStock, ordersToPrepare }));
});

// POST /v1/partner/uploads/product-image — multipart `file`; returns a key to put in `images`
partnerRouter.post("/uploads/product-image", imageUpload(MAX_PRODUCT_IMAGE_BYTES), async (req, res) => {
  const file = req.file!;
  const stored = await getPublicStorage().upload(file.buffer, { folder: partnerIdOf(req), mimeType: file.mimetype });
  res.status(201).json(ok(stored));
});

// GET /v1/partner/products
partnerRouter.get("/products", async (req, res) => {
  const products = await getPrisma().product.findMany({
    where: { partnerId: partnerIdOf(req), deletedAt: null },
    orderBy: { updatedAt: "desc" },
  });
  res.json(ok<ManagedProduct[]>(products.map(toManagedProduct)));
});

// GET /v1/partner/products/:id
partnerRouter.get("/products/:id", async (req, res) => {
  res.json(ok<ManagedProduct>(toManagedProduct(await ownProduct(req))));
});

// POST /v1/partner/products — goes to the admin approval queue (FR-43)
partnerRouter.post("/products", async (req, res) => {
  const input = body(req, productInputSchema);
  assertOwnImages(input.images, partnerIdOf(req));
  const product = await getPrisma().product.create({
    data: { ...input, partnerId: partnerIdOf(req), approvalStatus: "pending" },
  });
  res.status(201).json(ok<ManagedProduct>(toManagedProduct(product)));
});

// PUT /v1/partner/products/:id — full replace.
// Price-only changes go live immediately (FR-45); content changes to an approved product send it back for review.
partnerRouter.put("/products/:id", async (req, res) => {
  const input = body(req, productInputSchema);
  const product = await ownProduct(req);
  assertOwnImages(input.images, partnerIdOf(req));

  const changes = diffProduct(product, input);
  const contentChanged = REVIEWED_FIELDS.some((f) => f in changes);
  const approvalStatus =
    product.approvalStatus === "rejected" || (product.approvalStatus === "approved" && contentChanged)
      ? "pending"
      : product.approvalStatus;

  const updated = await getPrisma().product.update({
    where: { id: product.id },
    data: {
      ...input,
      approvalStatus,
      ...(approvalStatus === "pending" ? { rejectionReason: null } : {}),
    },
  });
  await invalidateCatalog();
  res.json(ok<ManagedProduct>(toManagedProduct(updated)));
});

// PATCH /v1/partner/products/:id/availability — out of stock hides it from the catalog (FR-47, FR-48)
partnerRouter.patch("/products/:id/availability", async (req, res) => {
  const { availability } = body(req, availabilitySchema);
  const product = await ownProduct(req);
  const updated = await getPrisma().product.update({ where: { id: product.id }, data: { availability } });
  await invalidateCatalog();
  res.json(ok<ManagedProduct>(toManagedProduct(updated)));
});

// DELETE /v1/partner/products/:id — soft delete (orders keep referring to it)
partnerRouter.delete("/products/:id", async (req, res) => {
  const product = await ownProduct(req);
  await getPrisma().product.update({ where: { id: product.id }, data: { deletedAt: new Date() } });
  await invalidateCatalog();
  res.json(ok({ id: product.id, deleted: true }));
});
