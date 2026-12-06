// Mirrors the Postgres enums in backend/prisma/schema.prisma.
// Keep the two in sync — see docs/database.md.

export const ROLES = ["admin", "partner", "customer_student", "customer_general"] as const;
export type Role = (typeof ROLES)[number];

export const CUSTOMER_ROLES = ["customer_student", "customer_general"] as const;
export type CustomerRole = (typeof CUSTOMER_ROLES)[number];

export const CUSTOMER_TYPES = ["student", "general"] as const;
export type CustomerType = (typeof CUSTOMER_TYPES)[number];

export const VERIFICATION_STATUSES = ["pending", "approved", "rejected"] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const PARTNER_STATUSES = ["active", "suspended", "terminated"] as const;
export type PartnerStatus = (typeof PARTNER_STATUSES)[number];

export const PRODUCT_CATEGORIES = ["laptop", "phone", "tablet", "accessory", "other"] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const PRODUCT_CONDITIONS = ["new", "grade_a", "grade_b", "grade_c"] as const;
export type ProductCondition = (typeof PRODUCT_CONDITIONS)[number];

export const AVAILABILITY = ["in_stock", "out_of_stock"] as const;
export type Availability = (typeof AVAILABILITY)[number];

export const APPROVAL_STATUSES = ["pending", "approved", "rejected"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "preparing",
  "ready_for_pickup",
  "in_transit",
  "delivered",
  "completed",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Statuses a partner may set from the portal. */
export const PARTNER_SETTABLE_STATUSES = ["preparing", "ready_for_pickup"] as const satisfies readonly OrderStatus[];

/** Statuses an admin may set manually (in_transit/delivered on the rider's behalf). */
export const ADMIN_SETTABLE_STATUSES = ["in_transit", "delivered", "cancelled"] as const satisfies readonly OrderStatus[];

export const INSTALLMENT_STATUSES = ["pending", "paid", "late", "defaulted"] as const;
export type InstallmentStatus = (typeof INSTALLMENT_STATUSES)[number];

export const PAYMENT_METHODS = ["bank_transfer"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ["pending", "confirmed", "rejected"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const INSTALLMENT_PLANS = [3, 6] as const;
export type InstallmentPlan = (typeof INSTALLMENT_PLANS)[number];

export const BLACKLIST_REASONS = ["payment_default", "fraud", "manual"] as const;
export type BlacklistReason = (typeof BLACKLIST_REASONS)[number];
