import { Router, type Request, type Router as ExpressRouter } from "express";
import {
  ACTIVE_ORDER_STATUSES,
  PENDING_ORDER_EXPIRY_HOURS,
  calculateOrderPricing,
  checkoutSchema,
  formatRupees,
  orderReference,
  paymentDoneSchema,
  type ApiSuccess,
  type CustomerOrder,
} from "@qisttech/shared";
import { HttpError } from "../../lib/http-error.js";
import { notify } from "../../lib/notify.js";
import { getPrisma } from "../../lib/prisma.js";
import { authOf } from "../../middleware/auth.js";
import { body } from "../../middleware/validate.js";
import { visibleInCatalog } from "../products/product.service.js";
import { addMonths, orderInclude, toCustomerOrder, trackingRow } from "./order.service.js";

/** /v1/customer — mounted behind requireAuth + requireVerifiedCustomer. */
export const customerOrdersRouter: ExpressRouter = Router();

const ok = <T>(data: T): ApiSuccess<T> => ({ ok: true, data });

async function ownOrder(req: Request) {
  const order = await getPrisma().order.findFirst({
    where: { id: String(req.params.id), customerId: authOf(req).userId },
    include: orderInclude,
  });
  if (!order) throw new HttpError(404, "not_found", "Order not found");
  return order;
}

/** A chosen option must be one the product offers; required when it offers any. */
function pickOption(options: string[], chosen: string | undefined, label: string, field: string): string | null {
  if (options.length === 0) return null;
  if (!chosen) {
    if (options.length === 1) return options[0]!;
    throw new HttpError(400, "option_required", `Choose a ${label}`, { field });
  }
  if (!options.includes(chosen)) throw new HttpError(400, "invalid_option", `That ${label} isn't available`, { field });
  return chosen;
}

// GET /v1/customer/orders
customerOrdersRouter.get("/orders", async (req, res) => {
  const orders = await getPrisma().order.findMany({
    where: { customerId: authOf(req).userId },
    include: orderInclude,
    orderBy: { createdAt: "desc" },
  });
  res.json(ok<CustomerOrder[]>(orders.map(toCustomerOrder)));
});

// GET /v1/customer/orders/:id
customerOrdersRouter.get("/orders/:id", async (req, res) => {
  res.json(ok<CustomerOrder>(toCustomerOrder(await ownOrder(req))));
});

// POST /v1/customer/orders — price locked now (BR-03); markup from the role, never the client (FR-18)
customerOrdersRouter.post("/orders", async (req, res) => {
  const input = body(req, checkoutSchema);
  const { userId, role } = authOf(req);
  const prisma = getPrisma();

  // Re-check from the database: the token could predate a rejection or blacklisting.
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { blacklist: true } });
  if (user.verificationStatus !== "approved") throw new HttpError(403, "not_verified", "Your account must be verified first");
  if (user.blacklist) throw new HttpError(403, "blacklisted", "This account can't place new orders. Contact QistTech.");

  const active = await prisma.order.findFirst({
    where: { customerId: userId, status: { in: [...ACTIVE_ORDER_STATUSES] } },
    select: { id: true },
  });
  if (active) {
    throw new HttpError(409, "active_order", "You already have an order in progress. You can order again once it's delivered.", {
      orderId: active.id,
    });
  }

  const product = await prisma.product.findFirst({ where: { id: input.productId, ...visibleInCatalog } });
  if (!product) throw new HttpError(404, "not_found", "This product isn't available any more");

  const selectedColor = pickOption(product.colorOptions, input.selectedColor, "color", "selectedColor");
  const selectedStorage = pickOption(product.storageOptions, input.selectedStorage, "storage option", "selectedStorage");
  const selectedRam = pickOption(product.ramOptions, input.selectedRam, "RAM option", "selectedRam");

  const customerType = role === "customer_student" ? "student" : "general";
  const pricing = calculateOrderPricing(product.price, customerType, input.plan);
  const now = new Date();

  const order = await prisma.order.create({
    data: {
      customerId: userId,
      productId: product.id,
      partnerId: product.partnerId,
      customerType,
      selectedColor,
      selectedStorage,
      selectedRam,
      productPriceAtOrder: pricing.productPrice,
      markupPercentage: pricing.markupPercentage,
      markupAmount: pricing.markupAmount,
      serviceFee: pricing.serviceFee,
      totalAmount: pricing.totalAmount,
      installmentPlan: pricing.installmentPlan,
      monthlyAmount: pricing.monthlyAmount,
      deliveryAddress: `${input.address}, ${input.area}, Lahore`,
      deliveryNotes: input.deliveryNotes ?? null,
      expiresAt: new Date(now.getTime() + PENDING_ORDER_EXPIRY_HOURS * 3_600_000),
      // Installment 1 is due now; 2..n are re-dated from the confirmation day when it's confirmed.
      installments: {
        create: pricing.installments.map((amount, i) => ({
          installmentNumber: i + 1,
          amount,
          dueDate: addMonths(now, i),
        })),
      },
    },
  });
  await trackingRow(order.id, "pending", "system", null, "Order placed");

  const loaded = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: orderInclude });
  res.status(201).json(ok<CustomerOrder>(toCustomerOrder(loaded)));
});

// POST /v1/customer/orders/:id/pay — "I've paid the first installment".
// MVP rule: this confirms the order straight away; the payment waits for an admin to check it.
customerOrdersRouter.post("/orders/:id/pay", async (req, res) => {
  const { reference } = body(req, paymentDoneSchema);
  const order = await ownOrder(req);
  if (order.status !== "pending") throw new HttpError(409, "not_pending", "This order isn't waiting for payment");
  if (order.expiresAt < new Date()) throw new HttpError(409, "expired", "The 48-hour payment window has passed. Please place a new order.");

  const first = order.installments.find((i) => i.installmentNumber === 1)!;
  const prisma = getPrisma();
  const now = new Date();

  await prisma.$transaction([
    prisma.payment.create({
      data: {
        orderId: order.id,
        installmentId: first.id,
        amount: first.amount,
        method: "bank_transfer",
        status: "pending", // admin confirms it in the portal
        bankReferenceNumber: reference ?? null,
      },
    }),
    prisma.installment.update({ where: { id: first.id }, data: { status: "paid", paidAt: now } }),
    // Installments 2..n fall due monthly from today, the confirmation day.
    ...order.installments
      .filter((i) => i.installmentNumber > 1)
      .map((i) => prisma.installment.update({ where: { id: i.id }, data: { dueDate: addMonths(now, i.installmentNumber - 1) } })),
    prisma.order.update({ where: { id: order.id }, data: { status: "confirmed", firstInstallmentPaid: true } }),
  ]);
  await trackingRow(order.id, "confirmed", "system", null, "First installment marked as paid");

  const ref = orderReference(order.id);
  await notify({
    userId: order.customerId,
    type: "order_confirmed",
    title: `Order ${ref} confirmed`,
    message: `Your order for ${order.product.name} is confirmed. We'll let you know when it's on the way. Next payment: ${formatRupees(order.installments[1]?.amount ?? 0)} in one month.`,
    channels: ["email", "sms", "in_app"],
  });
  await notify({
    userId: order.partner.userId,
    type: "order_confirmed",
    title: `New order ${ref}: ${order.product.name}`,
    message: `A customer ordered ${order.product.name}. Please prepare it within 48 hours and mark it ready for pickup in the partner portal.`,
    channels: ["email", "in_app"],
  });

  const loaded = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: orderInclude });
  res.json(ok<CustomerOrder>(toCustomerOrder(loaded)));
});

// POST /v1/customer/orders/:id/cancel — only before paying
customerOrdersRouter.post("/orders/:id/cancel", async (req, res) => {
  const order = await ownOrder(req);
  if (order.status !== "pending") {
    throw new HttpError(409, "not_cancellable", "Paid orders can't be cancelled here. Please contact QistTech.");
  }
  await getPrisma().order.update({
    where: { id: order.id },
    data: { status: "cancelled", cancelledReason: "Cancelled by customer" },
  });
  await trackingRow(order.id, "cancelled", "system", null, "Cancelled by customer");
  const loaded = await getPrisma().order.findUniqueOrThrow({ where: { id: order.id }, include: orderInclude });
  res.json(ok<CustomerOrder>(toCustomerOrder(loaded)));
});
