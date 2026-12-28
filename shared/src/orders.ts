import { z } from "zod";
import { INSTALLMENT_PLANS, type InstallmentStatus, type OrderStatus, type PaymentStatus, type ProductCondition } from "./enums.js";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Waiting for payment",
  confirmed: "Confirmed",
  preparing: "Being prepared",
  ready_for_pickup: "Ready for pickup",
  in_transit: "On the way",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** The delivery journey, in order (cancelled is off the path). */
export const ORDER_FLOW = ["pending", "confirmed", "preparing", "ready_for_pickup", "in_transit", "delivered"] as const;

/** Statuses that count as an "active" order (one at a time per customer at launch). */
export const ACTIVE_ORDER_STATUSES = ["pending", "confirmed", "preparing", "ready_for_pickup", "in_transit", "delivered"] as const;

/** Statuses in which monthly installments can be paid. */
export const PAYABLE_ORDER_STATUSES = ["confirmed", "preparing", "ready_for_pickup", "in_transit", "delivered"] as const satisfies readonly OrderStatus[];

/** Body of POST /v1/customer/orders. Price and markup are never sent — the API computes them. */
export const checkoutSchema = z.object({
  productId: z.uuid(),
  plan: z.coerce.number().refine((p) => (INSTALLMENT_PLANS as readonly number[]).includes(p), "Choose 3 or 6 months"),
  selectedColor: z.string().trim().max(100).optional().transform((v) => v || undefined),
  selectedStorage: z.string().trim().max(100).optional().transform((v) => v || undefined),
  selectedRam: z.string().trim().max(100).optional().transform((v) => v || undefined),
  address: z.string().trim().min(8, "Enter your house / street address").max(300),
  area: z.string().trim().min(2, "Enter your area or society").max(120),
  deliveryNotes: z.string().trim().max(500).optional().transform((v) => v || undefined),
});
export type CheckoutInput = z.input<typeof checkoutSchema>;

/**
 * Fields of POST /v1/customer/orders/:id/pay (first installment, receipt optional) and
 * POST /v1/customer/orders/:id/installments/:number/pay (monthly, receipt required in `file`).
 */
export const paymentDoneSchema = z.object({
  reference: z.string().trim().max(100).optional().transform((v) => v || undefined),
});

export const orderStatusUpdateSchema = z.object({
  status: z.enum(["preparing", "ready_for_pickup", "in_transit", "delivered", "cancelled"]),
  notes: z.string().trim().max(500).optional().transform((v) => v || undefined),
});

export const rejectPaymentSchema = z.object({
  reason: z.string().trim().min(5, "Say what's wrong with the payment").max(500),
});

export const adminOrderQuerySchema = z.object({
  status: z.enum(["pending", "confirmed", "preparing", "ready_for_pickup", "in_transit", "delivered", "completed", "cancelled"]).optional(),
  paymentReview: z.enum(["true"]).optional(),
});

/** Tabs of the admin installments page. An installment with a receipt waiting is in `review`, never `overdue`. */
export const ADMIN_INSTALLMENT_VIEWS = ["overdue", "upcoming", "review", "received", "all"] as const;
export type AdminInstallmentView = (typeof ADMIN_INSTALLMENT_VIEWS)[number];

export const adminInstallmentQuerySchema = z.object({
  view: z.enum(ADMIN_INSTALLMENT_VIEWS).default("overdue"),
  /** Customer name, phone or order reference. */
  q: z.string().trim().max(100).optional(),
});

// ─── Response types ─────────────────────────────────────────────────────────

export interface OrderProductSnapshot {
  id: string;
  name: string;
  image: string | null;
  condition: ProductCondition;
}

export interface OrderInstallment {
  id: string;
  number: number;
  amount: number;
  dueDate: string;
  status: InstallmentStatus;
  lateFee: number;
  paidAt: string | null;
}

export interface OrderPayment {
  id: string;
  installmentNumber: number;
  amount: number;
  status: PaymentStatus;
  reference: string | null;
  /** The receipt itself is private: admins open it with GET /v1/admin/payments/:id/receipt. */
  hasReceipt: boolean;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface OrderTrackingEvent {
  status: OrderStatus;
  notes: string | null;
  by: "admin" | "partner" | "system";
  at: string;
}

interface OrderBase {
  id: string;
  /** Short human-friendly reference, e.g. QT-7F3A2C. */
  reference: string;
  status: OrderStatus;
  product: OrderProductSnapshot;
  selectedColor: string | null;
  selectedStorage: string | null;
  selectedRam: string | null;
  installmentPlan: number;
  createdAt: string;
}

/** What the customer sees. */
export interface CustomerOrder extends OrderBase {
  productPriceAtOrder: number;
  markupPercentage: number;
  markupAmount: number;
  serviceFee: number;
  totalAmount: number;
  monthlyAmount: number;
  deliveryAddress: string;
  deliveryNotes: string | null;
  expiresAt: string;
  firstInstallmentPaid: boolean;
  cancelledReason: string | null;
  installments: OrderInstallment[];
  payments: OrderPayment[];
  tracking: OrderTrackingEvent[];
}

/** What the admin sees: everything, plus customer and partner. */
export interface AdminOrder extends CustomerOrder {
  customer: { id: string; fullName: string; email: string; phone: string; type: "student" | "general" };
  partner: { id: string; businessName: string };
  /** True when a payment is waiting for an admin to check it. */
  paymentToReview: boolean;
}

/** What the partner sees: no customer personal data (FR-51). */
export interface PartnerOrder extends OrderBase {
  confirmedAt: string | null;
  /** Partner must source within 48h of confirmation. */
  sourceBy: string | null;
  tracking: OrderTrackingEvent[];
}

export interface AdminOrderListItem {
  id: string;
  reference: string;
  status: OrderStatus;
  productName: string;
  customerName: string;
  partnerName: string;
  totalAmount: number;
  installmentPlan: number;
  paymentToReview: boolean;
  createdAt: string;
}

/** GET /v1/admin/payments/:id/receipt — short-lived signed link. */
export interface PaymentReceipt {
  url: string;
}

/** True while a payment for this installment is waiting for an admin to check it. */
export function isInstallmentInReview(order: Pick<CustomerOrder, "payments">, number: number): boolean {
  return order.payments.some((p) => p.installmentNumber === number && p.status === "pending");
}

/**
 * The installment the customer should pay next: the earliest one that is neither paid nor being
 * checked. Null when there is nothing to pay. Installments are paid in order.
 */
export function nextInstallmentToPay(order: Pick<CustomerOrder, "status" | "installments" | "payments">): OrderInstallment | null {
  if (!(PAYABLE_ORDER_STATUSES as readonly OrderStatus[]).includes(order.status)) return null;
  return order.installments.find((i) => i.status !== "paid" && !isInstallmentInReview(order, i.number)) ?? null;
}

export const orderReference = (id: string) => `QT-${id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;

export interface AdminInstallment {
  id: string;
  orderId: string;
  reference: string;
  number: number;
  installmentPlan: number;
  productName: string;
  customer: { fullName: string; phone: string };
  /** Only for overdue installments. */
  guarantor: { fullName: string; phone: string } | null;
  amount: number;
  lateFee: number;
  dueDate: string;
  /** Days past the due date (Pakistan's calendar); 0 when paid, not due yet, or being checked. */
  daysLate: number;
  status: InstallmentStatus;
  inReview: boolean;
  paidAt: string | null;
  guarantorContactedAt: string | null;
  legalNoticeFlaggedAt: string | null;
}

interface CountAndAmount {
  count: number;
  amount: number;
}

/** GET /v1/admin/installments. `count` is every match; `installments` stops at 500. Totals ignore the tab and search. */
export interface AdminInstallments {
  installments: AdminInstallment[];
  count: number;
  totals: { overdue: CountAndAmount; upcoming: CountAndAmount; review: CountAndAmount; received: CountAndAmount; defaulted: number };
}

/** GET /v1/admin/summary — counts for the admin sidebar badges and dashboard. */
export interface AdminSummary {
  verificationsPending: number;
  productsPending: number;
  paymentsToReview: number;
  installmentsOverdue: number;
  ordersNew: number;
  ordersReadyForPickup: number;
  ordersInTransit: number;
  ordersDelivered: number;
  liveProducts: number;
  verifiedCustomers: number;
  activePartners: number;
  /** Sum of locked totals of confirmed-or-later orders (not cancelled). */
  orderValue: number;
  recentOrders: AdminOrderListItem[];
}
