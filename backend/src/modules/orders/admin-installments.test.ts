import request from "supertest";
import { describe, expect, it } from "vitest";
import type { AdminInstallments } from "@qisttech/shared";
import { pakistanDate } from "../../lib/pakistan-time.js";
import { seedDeliveredOrder } from "../../test/seed-order.js";
import { loginAs, useTestApp } from "../../test/setup.js";

const ctx = useTestApp();

/** Installment 2 was due 8 days ago; 3 is due in about three weeks. */
async function setup() {
  const due = pakistanDate(new Date());
  due.setUTCDate(due.getUTCDate() - 8);
  const seeded = await seedDeliveredOrder(ctx, { due });
  await ctx.prisma.installment.update({ where: { id: seeded.second.id }, data: { status: "late", lateFee: 500, lateStage: 2 } });
  await ctx.prisma.payment.create({
    data: { orderId: seeded.order.id, installmentId: seeded.order.installments[0]!.id, amount: 29033, status: "confirmed" },
  });
  const token = async (email: string) => `Bearer ${(await loginAs(ctx, email, "staff-password", "portal")).body.data.accessToken}`;
  const admin = await token("admin@test.pk");
  const get = async (query = "") => {
    const res = await request(ctx.app).get(`/v1/admin/installments${query}`).set("Authorization", admin);
    expect(res.status).toBe(200);
    return res.body.data as AdminInstallments;
  };
  return { ...seeded, get, admin, partner: await token("shop@test.pk") };
}

const numbers = (d: AdminInstallments) => d.installments.map((i) => i.number);

describe("admin installments", () => {
  it("sorts every installment into the right tab, with matching totals", async () => {
    const { get, order, second } = await setup();
    const overdue = await get(); // overdue is the default
    expect(overdue.installments).toMatchObject([
      {
        number: 2, installmentPlan: 3, orderId: order.id, amount: 29033, lateFee: 500, daysLate: 8, status: "late", inReview: false,
        customer: { fullName: "Ayesha Malik", phone: "+923001234567" },
        guarantor: { fullName: "Imran Malik", phone: "+923007654321" },
      },
    ]);
    expect(overdue.totals).toEqual({
      overdue: { count: 1, amount: 29533 },
      upcoming: { count: 1, amount: 29034 },
      review: { count: 0, amount: 0 },
      received: { count: 1, amount: 29033 },
      defaulted: 0,
    });
    const upcoming = await get("?view=upcoming");
    expect(numbers(upcoming)).toEqual([3]);
    expect(upcoming.installments[0]).toMatchObject({ daysLate: 0, guarantor: null });
    expect(numbers(await get("?view=received"))).toEqual([1]);
    expect(numbers(await get("?view=all"))).toEqual([1, 2, 3]);

    // Once a receipt is waiting, it's the admin's move: no longer overdue.
    await ctx.prisma.payment.create({ data: { orderId: order.id, installmentId: second.id, amount: 29533 } });
    expect(numbers(await get())).toEqual([]);
    const review = await get("?view=review");
    expect(review.installments).toMatchObject([{ number: 2, inReview: true, daysLate: 0 }]);
    expect(review.totals).toMatchObject({ overdue: { count: 0, amount: 0 }, review: { count: 1, amount: 29533 } });
  });

  it("ignores what's owed on cancelled orders and counts defaults", async () => {
    const { get, order, second } = await setup();
    await ctx.prisma.installment.update({ where: { id: second.id }, data: { status: "defaulted" } });
    expect((await get()).totals).toMatchObject({ overdue: { count: 1 }, defaulted: 1 });
    await ctx.prisma.order.update({ where: { id: order.id }, data: { status: "cancelled" } });
    const after = await get("?view=all");
    expect(after.installments).toEqual([]);
    expect(after.totals).toMatchObject({ overdue: { count: 0 }, upcoming: { count: 0 }, defaulted: 0, received: { amount: 29033 } });
  });

  it("searches by name, phone and order reference", async () => {
    const { get, order } = await setup();
    const reference = `QT-${order.id.slice(0, 6).toUpperCase()}`;
    const found: Record<string, number> = {};
    for (const q of ["ayesha", "0300 1234567", "+923001234567", reference, "bilal", "0311 9999999", "QT-ZZZZZZ", "%", "_"]) {
      found[q] = (await get(`?q=${encodeURIComponent(q)}`)).count;
    }
    expect(found).toEqual({
      ayesha: 1, "0300 1234567": 1, "+923001234567": 1, [reference]: 1,
      bilal: 0, "0311 9999999": 0, "QT-ZZZZZZ": 0, "%": 0, _: 0,
    });
  });

  it("is for admins only, checks its input, and feeds the overdue badge", async () => {
    const { admin, partner } = await setup();
    const url = "/v1/admin/installments";
    expect((await request(ctx.app).get(url)).status).toBe(401);
    expect((await request(ctx.app).get(url).set("Authorization", partner)).status).toBe(403);
    expect((await request(ctx.app).get(`${url}?view=nope`).set("Authorization", admin)).status).toBe(400);
    expect((await request(ctx.app).get("/v1/admin/summary").set("Authorization", admin)).body.data.installmentsOverdue).toBe(1);
  });
});
