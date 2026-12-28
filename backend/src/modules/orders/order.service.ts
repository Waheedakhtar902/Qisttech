import {
  orderReference,
  type AdminOrder,
  type AdminOrderListItem,
  type CustomerOrder,
  type OrderTrackingEvent,
  type PartnerOrder,
} from "@qisttech/shared";
import type { OrderStatus, Prisma, TrackingActor } from "../../generated/prisma/client.js";
import { getPrisma } from "../../lib/prisma.js";
import { notify } from "../../lib/notify.js";
import { getPublicStorage } from "../../lib/public-storage.js";

export const orderInclude = {
  product: { select: { id: true, name: true, images: true, condition: true } },
  installments: { orderBy: { installmentNumber: "asc" } },
  payments: { orderBy: { createdAt: "asc" }, include: { installment: { select: { installmentNumber: true } } } },
  tracking: { orderBy: { createdAt: "asc" } },
  customer: { select: { id: true, fullName: true, email: true, phone: true, role: true } },
  partner: { select: { id: true, businessName: true, userId: true } },
} satisfies Prisma.OrderInclude;

export type LoadedOrder = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

const SOURCING_HOURS = 48;

function product(o: LoadedOrder) {
  const key = o.product.images[0];
  return { id: o.product.id, name: o.product.name, image: key ? getPublicStorage().url(key) : null, condition: o.product.condition };
}

function tracking(o: LoadedOrder): OrderTrackingEvent[] {
  return o.tracking.map((t) => ({ status: t.status, notes: t.notes, by: t.updatedByRole, at: t.createdAt.toISOString() }));
}

function base(o: LoadedOrder) {
  return {
    id: o.id,
    reference: orderReference(o.id),
    status: o.status,
    product: product(o),
    selectedColor: o.selectedColor,
    selectedStorage: o.selectedStorage,
    selectedRam: o.selectedRam,
    installmentPlan: o.installmentPlan,
    createdAt: o.createdAt.toISOString(),
  };
}

export function toCustomerOrder(o: LoadedOrder): CustomerOrder {
  return {
    ...base(o),
    productPriceAtOrder: o.productPriceAtOrder,
    markupPercentage: Number(o.markupPercentage),
    markupAmount: o.markupAmount,
    serviceFee: o.serviceFee,
    totalAmount: o.totalAmount,
    monthlyAmount: o.monthlyAmount,
    deliveryAddress: o.deliveryAddress,
    deliveryNotes: o.deliveryNotes,
    expiresAt: o.expiresAt.toISOString(),
    firstInstallmentPaid: o.firstInstallmentPaid,
    cancelledReason: o.cancelledReason,
    installments: o.installments.map((i) => ({
      id: i.id,
      number: i.installmentNumber,
      amount: i.amount,
      dueDate: i.dueDate.toISOString().slice(0, 10),
      status: i.status,
      lateFee: i.lateFee,
      paidAt: i.paidAt?.toISOString() ?? null,
    })),
    payments: o.payments.map((p) => ({
      id: p.id,
      installmentNumber: p.installment.installmentNumber,
      amount: p.amount,
      status: p.status,
      reference: p.bankReferenceNumber,
      hasReceipt: p.bankReceiptUrl !== null,
      rejectionReason: p.rejectionReason,
      createdAt: p.createdAt.toISOString(),
      reviewedAt: p.reviewedAt?.toISOString() ?? null,
    })),
    tracking: tracking(o),
  };
}

export function toAdminOrder(o: LoadedOrder): AdminOrder {
  return {
    ...toCustomerOrder(o),
    customer: {
      id: o.customer.id,
      fullName: o.customer.fullName,
      email: o.customer.email,
      phone: o.customer.phone,
      type: o.customerType,
    },
    partner: { id: o.partner.id, businessName: o.partner.businessName },
    paymentToReview: o.payments.some((p) => p.status === "pending"),
  };
}

export function toAdminListItem(o: LoadedOrder): AdminOrderListItem {
  return {
    id: o.id,
    reference: orderReference(o.id),
    status: o.status,
    productName: o.product.name,
    customerName: o.customer.fullName,
    partnerName: o.partner.businessName,
    totalAmount: o.totalAmount,
    installmentPlan: o.installmentPlan,
    paymentToReview: o.payments.some((p) => p.status === "pending"),
    createdAt: o.createdAt.toISOString(),
  };
}

/** Partners never get customer personal data (FR-51): no name, phone, email or address. */
export function toPartnerOrder(o: LoadedOrder): PartnerOrder {
  const confirmed = o.tracking.find((t) => t.status === "confirmed")?.createdAt ?? null;
  return {
    ...base(o),
    confirmedAt: confirmed?.toISOString() ?? null,
    sourceBy: confirmed ? new Date(confirmed.getTime() + SOURCING_HOURS * 3_600_000).toISOString() : null,
    tracking: tracking(o),
  };
}

/** Records a status change in `tracking` (the order history). */
export function trackingRow(orderId: string, status: OrderStatus, by: TrackingActor, userId: string | null, notes?: string) {
  return getPrisma().tracking.create({ data: { orderId, status, updatedByRole: by, updatedById: userId, notes: notes ?? null } });
}

/** Date `months` after `from`, as a UTC date (installment due dates). */
export function addMonths(from: Date, months: number): Date {
  const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() < day) d.setUTCDate(0); // 31 Jan + 1 month → 28/29 Feb, not 3 Mar
  return d;
}

/**
 * Completes a delivered order once every installment is paid and no payment is left to check.
 * Call after a payment is confirmed and after delivery (a customer may pay everything early).
 */
export async function completeIfFullyPaid(orderId: string): Promise<boolean> {
  const prisma = getPrisma();
  const { count } = await prisma.order.updateMany({
    where: {
      id: orderId,
      status: "delivered",
      installments: { every: { status: "paid" } },
      payments: { none: { status: "pending" } },
    },
    data: { status: "completed" },
  });
  if (count === 0) return false;
  await trackingRow(orderId, "completed", "system", null, "All installments paid");
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: orderInclude });
  await notify({
    userId: order.customerId,
    type: "order_status_changed",
    title: `Order ${orderReference(orderId)} is fully paid`,
    message: `You've paid every installment for your ${order.product.name}. Thank you! You can now place a new order.`,
    channels: ["email", "sms", "in_app"],
  });
  return true;
}

/** Cancels pending orders whose 48h payment window has passed (BR-17). Returns how many. */
export async function expirePendingOrders(now = new Date()): Promise<number> {
  const prisma = getPrisma();
  const expired = await prisma.order.findMany({ where: { status: "pending", expiresAt: { lt: now } }, select: { id: true } });
  for (const { id } of expired) {
    const { count } = await prisma.order.updateMany({
      where: { id, status: "pending" },
      data: { status: "cancelled", cancelledReason: "First installment not paid within 48 hours" },
    });
    if (count) await trackingRow(id, "cancelled", "system", null, "Payment window expired");
  }
  return expired.length;
}
