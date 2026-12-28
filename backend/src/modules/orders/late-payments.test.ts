import { describe, expect, it } from "vitest";
import { seedDeliveredOrder } from "../../test/seed-order.js";
import { useTestApp } from "../../test/setup.js";
import { pakistanDate } from "../../lib/pakistan-time.js";
import { findDueActions, isMessagingHour, nextAction, runLatePaymentsJob } from "./late-payments.job.js";

const DUE = "2027-01-28";
/** 10am in Pakistan, `days` after the due date. */
const day = (days: number) => new Date(Date.parse(`${DUE}T10:00:00+05:00`) + days * 86_400_000);

/** The step due `days` after the due date: "reminder", a stage number, or null. */
const at = (days: number, lateStage = 0, reminderSentAt: Date | null = null) => {
  const a = nextAction({ dueDate: new Date(DUE), lateStage, reminderSentAt }, day(days));
  return a?.kind === "escalate" ? a.stage.stage : (a?.kind ?? null);
};

describe("schedule", () => {
  it("reminds 3 days before and on the day, then escalates at 3, 7, 15 and 30 days", () => {
    expect([-4, -3, 0, 1, 2, 3, 6, 7, 14, 15, 29, 30, 90].map((d) => at(d))).toEqual([
      null, "reminder", "reminder", null, null, 1, 1, 2, 2, 3, 3, 4, 4,
    ]);
  });

  it("does nothing once a step is done", () => {
    expect(at(-2, 0, day(-3))).toBeNull();
    expect(at(0, 0, day(-3))).toBe("reminder");
    expect(at(0, 0, day(0))).toBeNull();
    expect([at(6, 1), at(14, 2), at(29, 3), at(90, 4)]).toEqual([null, null, null, null]);
  });

  it("follows Pakistan's calendar and daytime hours", () => {
    expect(pakistanDate(new Date("2027-01-27T18:59:00Z")).toISOString()).toContain("2027-01-27");
    expect(pakistanDate(new Date("2027-01-27T19:00:00Z")).toISOString()).toContain("2027-01-28"); // midnight in Lahore
    expect(["08:59", "09:00", "19:59", "20:00"].map((t) => isMessagingHour(new Date(`${DUE}T${t}:00+05:00`)))).toEqual([false, true, true, false]);
  });
});

const ctx = useTestApp();

const seed = (options: { guarantor?: boolean } = {}) => seedDeliveredOrder(ctx, { due: new Date(DUE), ...options });

const reload = (id: string) => ctx.prisma.installment.findUniqueOrThrow({ where: { id } });
const smsTo = (phone: string) => ctx.messenger.sms.filter((m) => m.to === phone);

describe("job", () => {
  it("walks one unpaid installment through every stage, each step exactly once", async () => {
    const { customer, second } = await seed();
    const none = { reminders: 0, escalations: 0, failed: 0 };
    const run = async (d: number) => {
      ctx.messenger.clear();
      const result = await runLatePaymentsJob(day(d));
      expect(await runLatePaymentsJob(day(d))).toEqual(none); // running again changes nothing
      return result;
    };

    expect(await run(-4)).toEqual(none);
    expect(await run(-3)).toEqual({ ...none, reminders: 1 });
    expect(smsTo(customer.phone)[0]!.body).toContain("Rs. 29,033 is due on 28 Jan 2027");
    expect(await run(0)).toEqual({ ...none, reminders: 1 });
    expect(ctx.messenger.emails.map((e) => e.subject)).toEqual(["Your installment is due today"]);

    expect(await run(3)).toEqual({ ...none, escalations: 1 });
    expect(await reload(second.id)).toMatchObject({ status: "late", lateFee: 0, lateStage: 1 });
    expect(ctx.messenger.emails.map((e) => e.to)).toEqual([customer.email]); // no admin alert yet
    expect(smsTo("+923007654321")).toHaveLength(0);

    await run(7);
    expect(await reload(second.id)).toMatchObject({ status: "late", lateFee: 500, lateStage: 2, guarantorContactedAt: day(7), legalNoticeFlaggedAt: null });
    expect(smsTo(customer.phone)[0]!.body).toContain("you owe Rs. 29,533");
    expect(smsTo("+923007654321")).toHaveLength(1);
    expect(ctx.messenger.emails.find((e) => e.to === "admin@test.pk")!.text).toContain("Imran Malik (+923007654321), was sent an SMS");

    await run(15);
    expect(await reload(second.id)).toMatchObject({ status: "late", lateFee: 1500, lateStage: 3, legalNoticeFlaggedAt: day(15) });
    expect(smsTo("+923007654321")).toHaveLength(0); // the guarantor is only contacted once
    expect(await ctx.prisma.blacklist.count()).toBe(0);

    // Day 30 is 27 Feb, so installment 3 (due 28 Feb) gets its own reminder in the same run.
    expect(await run(30)).toEqual({ reminders: 1, escalations: 1, failed: 0 });
    expect(await reload(second.id)).toMatchObject({ status: "defaulted", lateFee: 1500, lateStage: 4 });
    expect(await ctx.prisma.blacklist.findUnique({ where: { userId: customer.id } })).toMatchObject({ reason: "payment_default" });
    expect(ctx.messenger.emails.find((e) => e.to === "admin@test.pk")!.subject).toContain("defaulted");
  });

  it("two runs at the same moment don't double up", async () => {
    const { customer } = await seed();
    const [a, b] = await Promise.all([runLatePaymentsJob(day(7)), runLatePaymentsJob(day(7))]);
    expect(a.escalations + b.escalations).toBe(1);
    expect(smsTo(customer.phone)).toHaveLength(1);
    expect(smsTo("+923007654321")).toHaveLength(1);
  });

  it("leaves alone installments being checked, paid, or on orders that aren't live", async () => {
    const { order, second } = await seed();
    const payment = await ctx.prisma.payment.create({ data: { orderId: order.id, installmentId: second.id, amount: 29033 } });
    expect(await findDueActions(day(16))).toHaveLength(0);
    await ctx.prisma.payment.update({ where: { id: payment.id }, data: { status: "rejected" } });
    expect(await findDueActions(day(16))).toHaveLength(1);

    for (const status of ["pending", "cancelled", "completed"] as const) {
      await ctx.prisma.order.update({ where: { id: order.id }, data: { status } });
      expect(await findDueActions(day(16))).toHaveLength(0);
    }
    await ctx.prisma.order.update({ where: { id: order.id }, data: { status: "delivered" } });
    await ctx.prisma.installment.update({ where: { id: second.id }, data: { status: "paid" } });
    expect(await findDueActions(day(16))).toHaveLength(0);
  });

  it("catches up after downtime with one message and the right total fee", async () => {
    const { customer, second } = await seed();
    await runLatePaymentsJob(day(16));
    expect(await reload(second.id)).toMatchObject({ lateFee: 1500, lateStage: 3, guarantorContactedAt: day(16), legalNoticeFlaggedAt: day(16) });
    expect(smsTo(customer.phone)).toHaveLength(1);
  });

  it("tells the admin to call when the guarantor can't be texted, and still applies the fee", async () => {
    const { second } = await seed();
    const original = ctx.messenger.sendSms.bind(ctx.messenger);
    ctx.messenger.sendSms = async (m) => {
      if (m.to === "+923007654321") throw new Error("undeliverable");
      return original(m);
    };
    try {
      expect(await runLatePaymentsJob(day(7))).toEqual({ reminders: 0, escalations: 1, failed: 0 });
    } finally {
      ctx.messenger.sendSms = original;
    }
    expect(await reload(second.id)).toMatchObject({ lateFee: 500, guarantorContactedAt: null });
    expect(ctx.messenger.emails.find((e) => e.to === "admin@test.pk")!.text).toContain("Please call Imran Malik on +923007654321");
  });

  it("works without a guarantor and keeps an existing blacklist entry", async () => {
    const { customer } = await seed({ guarantor: false });
    await ctx.prisma.blacklist.create({ data: { userId: customer.id, reason: "manual", notes: "earlier" } });
    expect(await runLatePaymentsJob(day(31))).toMatchObject({ escalations: 1, failed: 0 });
    expect(await ctx.prisma.blacklist.findUnique({ where: { userId: customer.id } })).toMatchObject({ reason: "manual", notes: "earlier" });
  });
});
