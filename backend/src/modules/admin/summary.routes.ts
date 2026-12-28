import { Router, type Router as ExpressRouter } from "express";
import type { AdminSummary, ApiSuccess } from "@qisttech/shared";
import { getPrisma } from "../../lib/prisma.js";
import { overdueWhere } from "../orders/admin-installments.routes.js";
import { orderInclude, toAdminListItem } from "../orders/order.service.js";
import { visibleInCatalog } from "../products/product.service.js";

/** GET /v1/admin/summary — one call for the sidebar badges and the dashboard. Mounted behind admin auth. */
export const summaryRouter: ExpressRouter = Router();

summaryRouter.get("/", async (_req, res) => {
  const prisma = getPrisma();
  const customerRoles = { in: ["customer_student", "customer_general"] as ("customer_student" | "customer_general")[] };
  const [
    verificationsPending,
    productsPending,
    paymentsToReview,
    installmentsOverdue,
    ordersNew,
    ordersReadyForPickup,
    ordersInTransit,
    ordersDelivered,
    liveProducts,
    verifiedCustomers,
    activePartners,
    value,
    recent,
  ] = await Promise.all([
    prisma.user.count({ where: { role: customerRoles, verificationStatus: "pending", verificationSubmittedAt: { not: null } } }),
    prisma.product.count({ where: { approvalStatus: "pending", deletedAt: null } }),
    prisma.order.count({ where: { payments: { some: { status: "pending" } } } }),
    prisma.installment.count({ where: overdueWhere(new Date()) }),
    prisma.order.count({ where: { status: { in: ["confirmed", "preparing"] } } }),
    prisma.order.count({ where: { status: "ready_for_pickup" } }),
    prisma.order.count({ where: { status: "in_transit" } }),
    prisma.order.count({ where: { status: { in: ["delivered", "completed"] } } }),
    prisma.product.count({ where: visibleInCatalog }),
    prisma.user.count({ where: { role: customerRoles, verificationStatus: "approved" } }),
    prisma.partner.count({ where: { status: "active" } }),
    prisma.order.aggregate({ _sum: { totalAmount: true }, where: { status: { notIn: ["pending", "cancelled"] } } }),
    prisma.order.findMany({ include: orderInclude, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);

  const body: ApiSuccess<AdminSummary> = {
    ok: true,
    data: {
      verificationsPending,
      productsPending,
      paymentsToReview,
      installmentsOverdue,
      ordersNew,
      ordersReadyForPickup,
      ordersInTransit,
      ordersDelivered,
      liveProducts,
      verifiedCustomers,
      activePartners,
      orderValue: value._sum.totalAmount ?? 0,
      recentOrders: recent.map(toAdminListItem),
    },
  };
  res.json(body);
});
