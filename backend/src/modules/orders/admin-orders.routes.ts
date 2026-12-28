import { Router, type Router as ExpressRouter } from "express";
import {
  ORDER_STATUS_LABELS,
  adminOrderQuerySchema,
  formatRupees,
  orderReference,
  orderStatusUpdateSchema,
  rejectPaymentSchema,
  type AdminOrder,
  type AdminOrderListItem,
  type ApiSuccess,
  type PaymentReceipt,
} from "@qisttech/shared";
import type { OrderStatus } from "../../generated/prisma/client.js";
import { HttpError } from "../../lib/http-error.js";
import { notify } from "../../lib/notify.js";
import { getPrisma } from "../../lib/prisma.js";
import { getStorage } from "../../lib/storage.js";
import { authOf } from "../../middleware/auth.js";
import { body } from "../../middleware/validate.js";
import { completeIfFullyPaid, orderInclude, toAdminListItem, toAdminOrder, trackingRow } from "./order.service.js";

/** /v1/admin/orders and /v1/admin/payments — mounted behind requireAuth + requireRole("admin"). */
export const adminOrdersRouter: ExpressRouter = Router();
export const adminPaymentsRouter: ExpressRouter = Router();

const ok = <T>(data: T): ApiSuccess<T> => ({ ok: true, data });

async function load(id: string) {
  const order = await getPrisma().order.findUnique({ where: { id }, include: orderInclude });
  if (!order) throw new HttpError(404, "not_found", "Order not found");
  return order;
}

/** Which statuses an admin may move an order to, from each status. */
const ADMIN_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  pending: ["cancelled"],
  confirmed: ["preparing", "ready_for_pickup", "in_transit", "cancelled"],
  preparing: ["ready_for_pickup", "in_transit", "cancelled"],
  ready_for_pickup: ["in_transit", "cancelled"],
  in_transit: ["delivered"],
};

// GET /v1/admin/orders?status=&paymentReview=true
adminOrdersRouter.get("/", async (req, res) => {
  const { status, paymentReview } = adminOrderQuerySchema.parse(req.query);
  const orders = await getPrisma().order.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(paymentReview ? { payments: { some: { status: "pending" } } } : {}),
    },
    include: orderInclude,
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  res.json(ok<AdminOrderListItem[]>(orders.map(toAdminListItem)));
});

// GET /v1/admin/orders/:id
adminOrdersRouter.get("/:id", async (req, res) => {
  res.json(ok<AdminOrder>(toAdminOrder(await load(req.params.id))));
});

// PUT /v1/admin/orders/:id/status — incl. in_transit / delivered on the rider's behalf (FR-88)
adminOrdersRouter.put("/:id/status", async (req, res) => {
  const { status, notes } = body(req, orderStatusUpdateSchema);
  const order = await load(req.params.id);
  if (!ADMIN_TRANSITIONS[order.status]?.includes(status)) {
    throw new HttpError(409, "invalid_transition", `Can't move an order from "${ORDER_STATUS_LABELS[order.status]}" to "${ORDER_STATUS_LABELS[status]}"`);
  }
  await getPrisma().order.update({
    where: { id: order.id },
    data: { status, ...(status === "cancelled" ? { cancelledReason: notes ?? "Cancelled by QistTech" } : {}) },
  });
  await trackingRow(order.id, status, "admin", authOf(req).userId, notes);
  await notify({
    userId: order.customerId,
    type: status === "delivered" ? "order_delivered" : status === "cancelled" ? "order_cancelled" : "order_status_changed",
    title: `Order ${orderReference(order.id)}: ${ORDER_STATUS_LABELS[status]}`,
    message:
      status === "delivered"
        ? `Your ${order.product.name} has been delivered. Enjoy! Your next installment is due as scheduled.`
        : status === "cancelled"
          ? `Your order for ${order.product.name} was cancelled${notes ? `: ${notes}` : "."} Contact us if you have questions.`
          : `Your order for ${order.product.name} is now: ${ORDER_STATUS_LABELS[status]}.`,
    channels: status === "in_transit" || status === "delivered" || status === "cancelled" ? ["email", "sms", "in_app"] : ["in_app"],
  });
  if (status === "delivered") await completeIfFullyPaid(order.id);
  res.json(ok<AdminOrder>(toAdminOrder(await load(order.id))));
});

async function loadPayment(id: string) {
  const payment = await getPrisma().payment.findUnique({ where: { id } });
  if (!payment) throw new HttpError(404, "not_found", "Payment not found");
  if (payment.status !== "pending") throw alreadyReviewed();
  return payment;
}

const alreadyReviewed = () => new HttpError(409, "already_reviewed", "This payment has already been reviewed");

// GET /v1/admin/payments/:id/receipt — short-lived signed link to the private receipt photo
adminPaymentsRouter.get("/:id/receipt", async (req, res) => {
  const payment = await getPrisma().payment.findUnique({ where: { id: req.params.id }, select: { bankReceiptUrl: true } });
  if (!payment?.bankReceiptUrl) throw new HttpError(404, "not_found", "No receipt was uploaded for this payment");
  res.json(ok<PaymentReceipt>({ url: await getStorage().signedUrl(payment.bankReceiptUrl) }));
});

// PUT /v1/admin/payments/:id/confirm (FR-69) — the installment becomes paid; the last one completes the order
adminPaymentsRouter.put("/:id/confirm", async (req, res) => {
  const payment = await loadPayment(req.params.id);
  await getPrisma().$transaction(async (tx) => {
    const { count } = await tx.payment.updateMany({
      where: { id: payment.id, status: "pending" },
      data: { status: "confirmed", reviewedBy: authOf(req).userId, reviewedAt: new Date() },
    });
    if (count === 0) throw alreadyReviewed();
    // Installment 1 is already paid ("Payment done"). Others count as paid from when the customer sent the receipt.
    await tx.installment.updateMany({
      where: { id: payment.installmentId, status: { not: "paid" } },
      data: { status: "paid", paidAt: payment.createdAt },
    });
  });
  const order = await load(payment.orderId);
  const number = order.installments.find((i) => i.id === payment.installmentId)!.installmentNumber;
  await notify({
    userId: order.customerId,
    type: "payment_received",
    title: "Payment received",
    message: `We've confirmed your payment of ${formatRupees(payment.amount)} (installment ${number} of ${order.installmentPlan}) for order ${orderReference(order.id)}. Thank you!`,
    channels: ["email", "in_app"],
  });
  await completeIfFullyPaid(order.id);
  res.json(ok<AdminOrder>(toAdminOrder(await load(order.id))));
});

// PUT /v1/admin/payments/:id/reject — no money arrived: the installment is unpaid again.
// For the first installment, the order is cancelled (it was only confirmed on the customer's word).
adminPaymentsRouter.put("/:id/reject", async (req, res) => {
  const { reason } = body(req, rejectPaymentSchema);
  const payment = await loadPayment(req.params.id);
  const prisma = getPrisma();
  const installment = await prisma.installment.findUniqueOrThrow({ where: { id: payment.installmentId } });
  const isFirst = installment.installmentNumber === 1;

  await prisma.$transaction(async (tx) => {
    const { count } = await tx.payment.updateMany({
      where: { id: payment.id, status: "pending" },
      data: { status: "rejected", rejectionReason: reason, reviewedBy: authOf(req).userId, reviewedAt: new Date() },
    });
    if (count === 0) throw alreadyReviewed();
    // Later installments were never marked paid, so they simply stay as they are (pending or late).
    if (!isFirst) return;
    await tx.installment.update({ where: { id: installment.id }, data: { status: "pending", paidAt: null } });
    await tx.order.update({
      where: { id: payment.orderId },
      data: { status: "cancelled", firstInstallmentPaid: false, cancelledReason: `Payment not received: ${reason}` },
    });
  });
  if (isFirst) await trackingRow(payment.orderId, "cancelled", "admin", authOf(req).userId, `Payment not received: ${reason}`);

  const order = await load(payment.orderId);
  await notify({
    userId: order.customerId,
    type: "payment_rejected",
    title: `We couldn't confirm your payment (${orderReference(order.id)})`,
    message: isFirst
      ? `We couldn't find your first installment: ${reason} Your order has been cancelled. Contact us if you did pay.`
      : `We couldn't confirm your payment for installment ${installment.installmentNumber}: ${reason} Please upload a new receipt from your order page, or contact us.`,
    channels: ["email", "sms", "in_app"],
  });
  res.json(ok<AdminOrder>(toAdminOrder(order)));
});
