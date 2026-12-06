import type { AdminProduct, AdminProductListItem, CatalogProduct, CatalogProductDetail, ManagedProduct } from "@qisttech/shared";
import type { Prisma, Product } from "../../generated/prisma/client.js";
import { getPublicStorage } from "../../lib/public-storage.js";

export type ProductWithPartner = Product & { partner: { id: string; businessName: string; status: string } };

const imageUrl = (key: string) => getPublicStorage().url(key);

function specsOf(p: Product): Record<string, string> {
  return p.specs && typeof p.specs === "object" && !Array.isArray(p.specs) ? (p.specs as Record<string, string>) : {};
}

/** Products the public catalog may show (FR-01, BR-09, BR-13). */
export const visibleInCatalog: Prisma.ProductWhereInput = {
  approvalStatus: "approved",
  availability: "in_stock",
  deletedAt: null,
  partner: { status: "active" },
};

export function toCatalogProduct(p: Product): CatalogProduct {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    brand: p.brand,
    condition: p.condition,
    price: p.price,
    image: imageUrl(p.images[0] ?? ""),
  };
}

export function toCatalogDetail(p: Product): CatalogProductDetail {
  return {
    ...toCatalogProduct(p),
    model: p.model,
    description: p.description,
    specs: specsOf(p),
    colorOptions: p.colorOptions,
    storageOptions: p.storageOptions,
    ramOptions: p.ramOptions,
    images: p.images.map(imageUrl),
  };
}

export function toManagedProduct(p: Product): ManagedProduct {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    brand: p.brand,
    model: p.model,
    condition: p.condition,
    price: p.price,
    description: p.description,
    specs: specsOf(p),
    colorOptions: p.colorOptions,
    storageOptions: p.storageOptions,
    ramOptions: p.ramOptions,
    images: p.images.map((key) => ({ key, url: imageUrl(key) })),
    availability: p.availability,
    approvalStatus: p.approvalStatus,
    rejectionReason: p.rejectionReason,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export function toAdminListItem(p: ProductWithPartner): AdminProductListItem {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    condition: p.condition,
    price: p.price,
    image: p.images[0] ? imageUrl(p.images[0]) : null,
    approvalStatus: p.approvalStatus,
    availability: p.availability,
    partnerName: p.partner.businessName,
    updatedAt: p.updatedAt.toISOString(),
  };
}

export function toAdminProduct(
  p: ProductWithPartner & { edits: { id: string; changes: unknown; reason: string | null; createdAt: Date; admin: { fullName: string } }[] },
): AdminProduct {
  return {
    ...toManagedProduct(p),
    partner: { id: p.partner.id, businessName: p.partner.businessName, status: p.partner.status },
    approvedAt: p.approvedAt?.toISOString() ?? null,
    edits: p.edits.map((e) => ({
      id: e.id,
      editedBy: e.admin.fullName,
      changes: e.changes as AdminProduct["edits"][number]["changes"],
      reason: e.reason,
      createdAt: e.createdAt.toISOString(),
    })),
  };
}

/** Fields whose change sends an approved product back to admin review. Price and stock don't. */
export const REVIEWED_FIELDS = [
  "name",
  "category",
  "brand",
  "model",
  "condition",
  "description",
  "specs",
  "colorOptions",
  "storageOptions",
  "ramOptions",
  "images",
] as const;

/** Stable comparison of field values (sorts object keys so {a,b} equals {b,a}). */
function normalise(value: unknown): string {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return JSON.stringify(Object.fromEntries(Object.entries(value).toSorted(([a], [b]) => a.localeCompare(b))));
  }
  return JSON.stringify(value ?? null);
}

/** {field: {from, to}} for every field in `next` whose value differs from the product. */
export function diffProduct(product: Product, next: Record<string, unknown>): Record<string, { from: unknown; to: unknown }> {
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const [field, to] of Object.entries(next)) {
    if (to === undefined) continue;
    const from = field === "specs" ? specsOf(product) : (product as unknown as Record<string, unknown>)[field];
    if (normalise(from) !== normalise(to)) changes[field] = { from, to };
  }
  return changes;
}
