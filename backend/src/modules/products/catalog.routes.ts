import { Router, type Router as ExpressRouter } from "express";
import {
  CATALOG_PAGE_SIZE,
  INSTALLMENT_PLANS,
  calculateOrderPricing,
  catalogQuerySchema,
  type ApiSuccess,
  type CatalogPage,
  type CatalogProductDetail,
  type ProductPlans,
} from "@qisttech/shared";
import type { Prisma } from "../../generated/prisma/client.js";
import { cached } from "../../lib/catalog-cache.js";
import { HttpError } from "../../lib/http-error.js";
import { getPrisma } from "../../lib/prisma.js";
import { authOf, requireAuth, requireCustomer } from "../../middleware/auth.js";
import { toCatalogDetail, toCatalogProduct, visibleInCatalog } from "./product.service.js";

/** /v1/catalog — public (FR-01..04), except /plans which needs a customer session. */
export const catalogRouter: ExpressRouter = Router();

const ok = <T>(data: T): ApiSuccess<T> => ({ ok: true, data });

const orderBy: Record<string, Prisma.ProductOrderByWithRelationInput[]> = {
  newest: [{ approvedAt: "desc" }, { id: "asc" }],
  price_asc: [{ price: "asc" }, { id: "asc" }],
  price_desc: [{ price: "desc" }, { id: "asc" }],
};

// GET /v1/catalog/products?q=&category=&condition=&minPrice=&maxPrice=&sort=&page=
catalogRouter.get("/products", async (req, res) => {
  const query = catalogQuerySchema.parse(req.query);
  const page = await cached<CatalogPage>("list", query, async () => {
    const where: Prisma.ProductWhereInput = {
      ...visibleInCatalog,
      ...(query.category ? { category: query.category } : {}),
      ...(query.condition ? { condition: query.condition } : {}),
      ...(query.minPrice !== undefined || query.maxPrice !== undefined
        ? { price: { gte: query.minPrice, lte: query.maxPrice } }
        : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: "insensitive" } },
              { brand: { contains: query.q, mode: "insensitive" } },
              { model: { contains: query.q, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const prisma = getPrisma();
    const [items, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: orderBy[query.sort],
        skip: (query.page - 1) * CATALOG_PAGE_SIZE,
        take: CATALOG_PAGE_SIZE,
      }),
      prisma.product.count({ where }),
    ]);
    return { items: items.map(toCatalogProduct), page: query.page, pageSize: CATALOG_PAGE_SIZE, total };
  });
  res.setHeader("Cache-Control", "public, max-age=60");
  res.json(ok(page));
});

async function loadVisible(id: string) {
  const product = await getPrisma().product.findFirst({ where: { id, ...visibleInCatalog } });
  if (!product) throw new HttpError(404, "not_found", "This product isn't available");
  return product;
}

// GET /v1/catalog/products/:id
catalogRouter.get("/products/:id", async (req, res) => {
  const { id } = req.params;
  const detail = await cached<CatalogProductDetail>("detail", id, async () => toCatalogDetail(await loadVisible(id)));
  res.setHeader("Cache-Control", "public, max-age=60");
  res.json(ok(detail));
});

// GET /v1/catalog/products/:id/plans — markup from the session's role, never from the client (FR-18)
catalogRouter.get("/products/:id/plans", requireAuth, requireCustomer, async (req, res) => {
  const product = await loadVisible(String(req.params.id));
  const customerType = authOf(req).role === "customer_student" ? "student" : "general";
  const quotes = INSTALLMENT_PLANS.map((plan) => calculateOrderPricing(product.price, customerType, plan));
  const first = quotes[0]!;
  res.setHeader("Cache-Control", "private, no-store");
  res.json(
    ok<ProductPlans>({
      productId: product.id,
      productPrice: product.price,
      customerType,
      markupPercentage: first.markupPercentage,
      markupAmount: first.markupAmount,
      serviceFee: first.serviceFee,
      plans: quotes.map((q) => ({
        plan: q.installmentPlan,
        monthlyAmount: q.monthlyAmount,
        lastAmount: q.installments.at(-1)!,
        totalAmount: q.totalAmount,
      })),
    }),
  );
});
