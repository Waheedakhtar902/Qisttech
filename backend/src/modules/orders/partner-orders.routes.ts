import { Router, type Request, type Router as ExpressRouter } from "express";
import {
  ORDER_STATUS_LABELS,
  orderReference,
  orderStatusUpdateSchema,
  type ApiSuccess,
  type PartnerOrder,
} from "@qisttech/shared";
import type { OrderStatus } from "../../generated/prisma/client.js";
import { HttpError } from "../../lib/http-error.js";
import { notify } from "../../lib/notify.js";
import { getPrisma } from "../../lib/prisma.js";
import { authOf } from "../../middleware/auth.js";
import { body } from "../../middleware/validate.js";
import { orderInclude, toPartnerOrder, trackingRow } from "./order.service.js";

/**
 * /v1/partner/orders — mounted inside the partner router (requireAuth + partner + loadPartner).
 * Only the partner's own orders, never pending ones, and never customer personal data (FR-49..53).
 */
export const partnerOrdersRouter: ExpressRouter = Router();

const ok = <T>(data: T): ApiSuccess<T> => ({ ok: true, data });

const PARTNER_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  confirmed: ["preparing", "ready_for_pickup"],
  preparing: ["ready_for_pickup"],
};

const visibleToPartner = (req: Request) => ({ partnerId: req.partnerId!, status: { not: "pending" as const } });

async function ownOrder(req: Request) {
  const order = await getPrisma().order.findFirst({
    where: { id: String(req.params.id), ...visibleToPartner(req) },
    include: orderInclude,
  });
  if (!order) throw new HttpError(404, "not_found", "Order not found");
  return order;
}

// GET /v1/partner/orders
partnerOrdersRouter.get("/", async (req, res) => {
  const orders = await getPrisma().order.findMany({
    where: visibleToPartner(req),
    include: orderInclude,
    orderBy: { createdAt: "desc" },
  });
  res.json(ok<PartnerOrder[]>(orders.map(toPartnerOrder)));
});

// GET /v1/partner/orders/:id
partnerOrdersRouter.get("/:id", async (req, res) => {
  res.json(ok<PartnerOrder>(toPartnerOrder(await ownOrder(req))));
});

// PUT /v1/partner/orders/:id/status — preparing, ready_for_pickup
partnerOrdersRouter.put("/:id/status", async (req, res) => {
  const { status, notes } = body(req, orderStatusUpdateSchema);
  const order = await ownOrder(req);
  if (!PARTNER_TRANSITIONS[order.status]?.includes(status)) {
    throw new HttpError(409, "invalid_transition", `You can't change this order from "${ORDER_STATUS_LABELS[order.status]}" to "${ORDER_STATUS_LABELS[status]}"`);
  }
  await getPrisma().order.update({ where: { id: order.id }, data: { status } });
  await trackingRow(order.id, status, "partner", authOf(req).userId, notes);
  await notify({
    userId: order.customerId,
    type: "order_status_changed",
    title: `Order ${orderReference(order.id)}: ${ORDER_STATUS_LABELS[status]}`,
    message: `Your order for ${order.product.name} is now: ${ORDER_STATUS_LABELS[status]}.`,
    channels: ["in_app"],
  });
  res.json(ok<PartnerOrder>(toPartnerOrder(await ownOrder(req))));
});
