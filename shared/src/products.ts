import { z } from "zod";
import { MIN_PRODUCT_IMAGES } from "./constants.js";
import {
  APPROVAL_STATUSES,
  AVAILABILITY,
  PRODUCT_CATEGORIES,
  PRODUCT_CONDITIONS,
  type ApprovalStatus,
  type Availability,
  type InstallmentPlan,
  type ProductCategory,
  type ProductCondition,
} from "./enums.js";

export const MAX_PRODUCT_IMAGES = 10;
export const MAX_PRODUCT_IMAGE_BYTES = 8 * 1024 * 1024;
export const MIN_PRODUCT_PRICE = 1_000;
export const MAX_PRODUCT_PRICE = 1_000_000;

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  laptop: "Laptop",
  phone: "Phone",
  tablet: "Tablet",
  accessory: "Accessory",
  other: "Other",
};

export const CONDITION_LABELS: Record<ProductCondition, string> = {
  new: "New",
  grade_a: "Grade A",
  grade_b: "Grade B",
  grade_c: "Grade C",
};

export const CONDITION_DESCRIPTIONS: Record<ProductCondition, string> = {
  new: "Brand new, sealed box.",
  grade_a: "Like new. No visible marks.",
  grade_b: "Light signs of use. Fully working.",
  grade_c: "Visible wear. Fully working.",
};

const optionList = z
  .array(z.string().trim().min(1).max(60))
  .max(10, "At most 10 options")
  .default([])
  .transform((list) => [...new Set(list)]);

/** Free-form specs, e.g. { "Processor": "Intel Core i5 10th Gen" }. */
export const specsSchema = z
  .record(z.string().trim().min(1).max(40), z.string().trim().min(1).max(200))
  .refine((s) => Object.keys(s).length <= 20, "At most 20 specs")
  .default({});

/** An uploaded image key, as returned by the image upload endpoint. */
export const imageKeySchema = z.string().min(1).max(300);

/** Body of POST /v1/partner/products and PUT /v1/partner/products/:id (full replace). */
export const productInputSchema = z.object({
  name: z.string().trim().min(3, "Enter the product name").max(255),
  category: z.enum(PRODUCT_CATEGORIES),
  brand: z.string().trim().max(100).optional().transform((v) => v || null),
  model: z.string().trim().max(255).optional().transform((v) => v || null),
  condition: z.enum(PRODUCT_CONDITIONS),
  price: z.coerce
    .number()
    .int("Price must be whole rupees")
    .min(MIN_PRODUCT_PRICE, `Price must be at least Rs. ${MIN_PRODUCT_PRICE.toLocaleString("en-PK")}`)
    .max(MAX_PRODUCT_PRICE, `Price must be at most Rs. ${MAX_PRODUCT_PRICE.toLocaleString("en-PK")}`),
  description: z.string().trim().max(5000).optional().transform((v) => v || null),
  specs: specsSchema,
  colorOptions: optionList,
  storageOptions: optionList,
  ramOptions: optionList,
  images: z
    .array(imageKeySchema)
    .min(MIN_PRODUCT_IMAGES, `Add at least ${MIN_PRODUCT_IMAGES} photos`)
    .max(MAX_PRODUCT_IMAGES, `At most ${MAX_PRODUCT_IMAGES} photos`)
    .refine((list) => new Set(list).size === list.length, "Each photo can only be used once"),
});
export type ProductInput = z.input<typeof productInputSchema>;

export const availabilitySchema = z.object({ availability: z.enum(AVAILABILITY) });

/** Body of PUT /v1/admin/products/:id — any subset of fields, plus why. */
export const adminProductEditSchema = productInputSchema
  .partial()
  .extend({ reason: z.string().trim().min(3, "Say why you changed it").max(500) })
  .refine((v) => Object.keys(v).some((k) => k !== "reason"), "Change at least one field");
export type AdminProductEditInput = z.input<typeof adminProductEditSchema>;

export const rejectProductSchema = z.object({
  reason: z.string().trim().min(5, "Tell the partner what to fix (at least 5 characters)").max(1000),
});

export const CATALOG_SORTS = ["newest", "price_asc", "price_desc"] as const;
export const CATALOG_PAGE_SIZE = 24;

/** Query of GET /v1/catalog/products. */
export const catalogQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.enum(PRODUCT_CATEGORIES).optional(),
  condition: z.enum(PRODUCT_CONDITIONS).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  sort: z.enum(CATALOG_SORTS).default("newest"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});
export type CatalogQuery = z.output<typeof catalogQuerySchema>;

export const adminProductQuerySchema = z.object({
  status: z.enum(APPROVAL_STATUSES).optional(),
});

// ─── Response types ─────────────────────────────────────────────────────────

export interface ProductImage {
  key: string;
  url: string;
}

/** A card in the public catalog. */
export interface CatalogProduct {
  id: string;
  name: string;
  category: ProductCategory;
  brand: string | null;
  condition: ProductCondition;
  price: number;
  image: string;
}

export interface CatalogPage {
  items: CatalogProduct[];
  page: number;
  pageSize: number;
  total: number;
}

/** GET /v1/catalog/products/:id */
export interface CatalogProductDetail extends CatalogProduct {
  model: string | null;
  description: string | null;
  specs: Record<string, string>;
  colorOptions: string[];
  storageOptions: string[];
  ramOptions: string[];
  images: string[];
}

export interface InstallmentPlanQuote {
  plan: InstallmentPlan;
  monthlyAmount: number;
  lastAmount: number;
  totalAmount: number;
}

/** GET /v1/catalog/products/:id/plans — priced for the signed-in customer's type. */
export interface ProductPlans {
  productId: string;
  productPrice: number;
  customerType: "student" | "general";
  markupPercentage: number;
  markupAmount: number;
  serviceFee: number;
  plans: InstallmentPlanQuote[];
}

/** A product as its partner (or an admin) sees it. */
export interface ManagedProduct {
  id: string;
  name: string;
  category: ProductCategory;
  brand: string | null;
  model: string | null;
  condition: ProductCondition;
  price: number;
  description: string | null;
  specs: Record<string, string>;
  colorOptions: string[];
  storageOptions: string[];
  ramOptions: string[];
  images: ProductImage[];
  availability: Availability;
  approvalStatus: ApprovalStatus;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminProduct extends ManagedProduct {
  partner: { id: string; businessName: string; status: string };
  approvedAt: string | null;
  edits: { id: string; editedBy: string; changes: Record<string, { from: unknown; to: unknown }>; reason: string | null; createdAt: string }[];
}

export interface PartnerStats {
  live: number;
  pendingApproval: number;
  rejected: number;
  outOfStock: number;
  /** Confirmed or preparing orders the partner still has to get ready. */
  ordersToPrepare: number;
}

/** Row of GET /v1/admin/products. */
export interface AdminProductListItem {
  id: string;
  name: string;
  category: ProductCategory;
  condition: ProductCondition;
  price: number;
  image: string | null;
  approvalStatus: ApprovalStatus;
  availability: Availability;
  partnerName: string;
  updatedAt: string;
}
