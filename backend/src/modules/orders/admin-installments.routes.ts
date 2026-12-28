import { Router, type Router as ExpressRouter } from "express";
import {
  PAYABLE_ORDER_STATUSES,
  adminInstallmentQuerySchema,
  orderReference,
  type AdminInstallment,
  type AdminInstallmentView,
  type AdminInstallments,
  type ApiSuccess,
} from "@qisttech/shared";
import type { Prisma } from "../../generated/prisma/client.js";
import { daysBetween, pakistanDate } from "../../lib/pakistan-time.js";
import { getPrisma } from "../../lib/prisma.js";

/** /v1/admin/installments — mounted behind requireAuth + requireRole("admin"). */
export const adminInstallmentsRouter: ExpressRouter = Router();

const MAX_ROWS = 500;

/** Owed on a live order, with no receipt waiting to be checked. */
const owed = {
  status: { not: "paid" },
  order: { status: { in: [...PAYABLE_ORDER_STATUSES] } },
  payments: { none: { status: "pending" } },
} satisfies Prisma.InstallmentWhereInput;

/** Overdue by date, so an installment counts from the day after it's due (the job marks it `late` at day 3). */
export const overdueWhere = (now: Date) => ({ ...owed, dueDate: { lt: pakistanDate(now) } }) satisfies Prisma.InstallmentWhereInput;

function whereFor(view: AdminInstallmentView, now: Date): Prisma.InstallmentWhereInput {
  switch (view) {
    case "overdue":
      return overdueWhere(now);
    case "upcoming":
      return { ...owed, dueDate: { gte: pakistanDate(now) } };
    case "review":
      return { payments: { some: { status: "pending" } } };
    case "received":
      return { payments: { some: { status: "confirmed" } } };
    case "all":
      return { order: { status: { notIn: ["pending", "cancelled"] } } };
  }
}

/** Matches a customer's name or phone, or an order reference (QT-7F3A2C = the first 6 characters of the order id). */
function searchFor(q: string): Prisma.InstallmentWhereInput {
  const reference = /^(?:qt-)?([0-9a-f]{6})$/i.exec(q)?.[1];
  const name = q.replace(/[\\%_]/g, "\\$&"); // Prisma leaves LIKE wildcards active
  const phone = q.replace(/[\s-]/g, "").replace(/^0/, "");
  return {
    OR: [
      { order: { customer: { fullName: { contains: name, mode: "insensitive" } } } },
      ...(/^\+?\d{4,}$/.test(phone) ? [{ order: { customer: { phone: { contains: phone } } } }] : []),
      ...(reference ? [{ order: { id: { startsWith: reference.toLowerCase() } } }] : []),
    ],
  };
}

// GET /v1/admin/installments?view=overdue|upcoming|review|received|all&q= (FR-71, FR-72)
adminInstallmentsRouter.get("/", async (req, res) => {
  const { view, q } = adminInstallmentQuerySchema.parse(req.query);
  const prisma = getPrisma();
  const now = new Date();
  const today = pakistanDate(now);
  const where = { AND: [whereFor(view, now), ...(q ? [searchFor(q)] : [])] } satisfies Prisma.InstallmentWhereInput;

  const [rows, count, overdue, upcoming, defaulted, payments] = await Promise.all([
    prisma.installment.findMany({
      where,
      orderBy: [{ dueDate: view === "received" ? "desc" : "asc" }, { id: "asc" }],
      take: MAX_ROWS,
      include: {
        payments: { where: { status: "pending" }, select: { id: true } },
        order: {
          select: {
            id: true,
            installmentPlan: true,
            product: { select: { name: true } },
            customer: { select: { fullName: true, phone: true, guarantor: { select: { fullName: true, phone: true } } } },
          },
        },
      },
    }),
    prisma.installment.count({ where }),
    // Totals cover everything, whatever the tab or search.
    prisma.installment.aggregate({ where: whereFor("overdue", now), _count: true, _sum: { amount: true, lateFee: true } }),
    prisma.installment.aggregate({ where: whereFor("upcoming", now), _count: true, _sum: { amount: true, lateFee: true } }),
    prisma.installment.count({ where: { ...owed, status: "defaulted" } }),
    prisma.payment.groupBy({ by: ["status"], _count: true, _sum: { amount: true } }),
  ]);

  const owedTotal = (a: typeof overdue) => ({ count: a._count, amount: (a._sum.amount ?? 0) + (a._sum.lateFee ?? 0) });
  const paymentTotal = (status: "pending" | "confirmed") => {
    const group = payments.find((p) => p.status === status);
    return { count: group?._count ?? 0, amount: group?._sum.amount ?? 0 };
  };

  const installments = rows.map((i): AdminInstallment => {
    const inReview = i.payments.length > 0;
    const daysLate = i.status === "paid" || inReview ? 0 : Math.max(0, daysBetween(i.dueDate, today));
    const { customer } = i.order;
    return {
      id: i.id,
      orderId: i.order.id,
      reference: orderReference(i.order.id),
      number: i.installmentNumber,
      installmentPlan: i.order.installmentPlan,
      productName: i.order.product.name,
      customer: { fullName: customer.fullName, phone: customer.phone },
      guarantor: daysLate > 0 && customer.guarantor ? { fullName: customer.guarantor.fullName, phone: customer.guarantor.phone } : null,
      amount: i.amount,
      lateFee: i.lateFee,
      dueDate: i.dueDate.toISOString().slice(0, 10),
      daysLate,
      status: i.status,
      inReview,
      paidAt: i.paidAt?.toISOString() ?? null,
      guarantorContactedAt: i.guarantorContactedAt?.toISOString() ?? null,
      legalNoticeFlaggedAt: i.legalNoticeFlaggedAt?.toISOString() ?? null,
    };
  });

  const body: ApiSuccess<AdminInstallments> = {
    ok: true,
    data: {
      installments,
      count,
      totals: {
        overdue: owedTotal(overdue),
        upcoming: owedTotal(upcoming),
        review: paymentTotal("pending"),
        received: paymentTotal("confirmed"),
        defaulted,
      },
    },
  };
  res.json(body);
});
