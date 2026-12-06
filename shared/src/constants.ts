import type { CustomerType } from "./enums.js";

/** Flat service fee on every order, in whole rupees. */
export const SERVICE_FEE = 1500;

/** Markup percentage by customer type. */
export const MARKUP_PERCENTAGE: Record<CustomerType, number> = {
  student: 7,
  general: 10,
};

/** Minimum images a partner must upload per product. */
export const MIN_PRODUCT_IMAGES = 4;

/** Unpaid pending orders are cancelled after this many hours. */
export const PENDING_ORDER_EXPIRY_HOURS = 48;

/**
 * Late payment escalation, in days relative to the due date.
 * `lateFeeTotal` is the cumulative late fee on the installment after that stage.
 * See CLAUDE.md "Late Payment Schedule".
 */
export const LATE_STAGES = [
  { stage: 1, daysLate: 3, lateFeeTotal: 0, action: "warning" },
  { stage: 2, daysLate: 7, lateFeeTotal: 500, action: "fee_guarantor_admin_alert" },
  { stage: 3, daysLate: 15, lateFeeTotal: 1500, action: "fee_legal_notice" },
  { stage: 4, daysLate: 30, lateFeeTotal: 1500, action: "default_blacklist" },
] as const;

/** Reminder days relative to the due date (negative = before). */
export const REMINDER_DAYS = [-3, 0] as const;
