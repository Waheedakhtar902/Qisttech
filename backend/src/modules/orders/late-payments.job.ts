import { LATE_STAGES, PAYABLE_ORDER_STATUSES, REMINDER_DAYS, formatRupees, orderReference } from "@qisttech/shared";
import type { Prisma } from "../../generated/prisma/client.js";
import { getMessenger } from "../../lib/messaging.js";
import { notify } from "../../lib/notify.js";
import { daysBetween, pakistanDate, pakistanHour } from "../../lib/pakistan-time.js";
import { getPrisma } from "../../lib/prisma.js";

/**
 * Payment reminders and late-payment escalation (CLAUDE.md "Late Payment Schedule").
 *
 * Safe to run as often as you like (NFR-11): every step is first claimed in the database
 * (`reminder_sent_at`, `late_stage`), and only the run that claimed it sends the messages.
 * If the job was down for a while, an installment moves straight to the stage its age calls
 * for: fees are cumulative totals, and only the latest message is sent.
 */

type LateStage = (typeof LATE_STAGES)[number];
export type JobAction = { kind: "reminder" } | { kind: "escalate"; stage: LateStage };

/** Messages go out only in the daytime, Pakistan time. */
const FIRST_HOUR = 9;
const LAST_HOUR = 20;

export const isMessagingHour = (now: Date) => pakistanHour(now) >= FIRST_HOUR && pakistanHour(now) < LAST_HOUR;

/** What an unpaid installment needs today, if anything. */
export function nextAction(
  i: { dueDate: Date; lateStage: number; reminderSentAt: Date | null },
  now: Date,
): JobAction | null {
  const daysLate = daysBetween(i.dueDate, pakistanDate(now));
  if (daysLate > 0) {
    const stage = LATE_STAGES.findLast((s) => daysLate >= s.daysLate);
    return stage && stage.stage > i.lateStage ? { kind: "escalate", stage } : null;
  }
  if (daysLate < REMINDER_DAYS[0]) return null;
  // Two reminders: one in the days before, one on the due date itself.
  const remindedSince = daysLate === 0 ? i.reminderSentAt && pakistanDate(i.reminderSentAt) >= i.dueDate : i.reminderSentAt;
  return remindedSince ? null : { kind: "reminder" };
}

/** Unpaid, on a live order, and with no receipt waiting for an admin (the customer has done their part). */
const chaseable = {
  status: { in: ["pending", "late"] },
  order: { status: { in: [...PAYABLE_ORDER_STATUSES] } },
  payments: { none: { status: "pending" } },
} satisfies Prisma.InstallmentWhereInput;

const include = {
  order: {
    select: {
      id: true,
      customerId: true,
      installmentPlan: true,
      product: { select: { name: true } },
      customer: { select: { fullName: true, phone: true, guarantor: true } },
    },
  },
} satisfies Prisma.InstallmentInclude;

type DueInstallment = Prisma.InstallmentGetPayload<{ include: typeof include }>;

/** Every installment that needs something now. Read-only (also used by the preview command). */
export async function findDueActions(now: Date): Promise<{ installment: DueInstallment; action: JobAction }[]> {
  const until = pakistanDate(now);
  until.setUTCDate(until.getUTCDate() - REMINDER_DAYS[0]);
  const installments = await getPrisma().installment.findMany({
    where: { ...chaseable, dueDate: { lte: until } },
    include,
    orderBy: { dueDate: "asc" },
  });
  return installments.flatMap((installment) => {
    const action = nextAction(installment, now);
    return action ? [{ installment, action }] : [];
  });
}

export interface JobResult {
  reminders: number;
  escalations: number;
  failed: number;
}

export async function runLatePaymentsJob(now = new Date()): Promise<JobResult> {
  const result: JobResult = { reminders: 0, escalations: 0, failed: 0 };
  for (const { installment, action } of await findDueActions(now)) {
    try {
      if (action.kind === "reminder") {
        if (await remind(installment, now)) result.reminders++;
      } else if (await escalate(installment, action.stage, now)) {
        result.escalations++;
      }
    } catch (err) {
      // One bad row must not stop everyone else's reminders.
      result.failed++;
      console.error(`Late-payments job failed for installment ${installment.id}:`, err);
    }
  }
  return result;
}

const dateLabel = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const describe = (i: DueInstallment) =>
  `installment ${i.installmentNumber} of ${i.order.installmentPlan} for your ${i.order.product.name} (order ${orderReference(i.order.id)})`;

async function remind(i: DueInstallment, now: Date): Promise<boolean> {
  const { count } = await getPrisma().installment.updateMany({
    where: { id: i.id, reminderSentAt: i.reminderSentAt, ...chaseable },
    data: { reminderSentAt: now },
  });
  if (count === 0) return false;

  const today = daysBetween(i.dueDate, pakistanDate(now)) === 0;
  await notify({
    userId: i.order.customerId,
    type: "payment_reminder",
    title: today ? "Your installment is due today" : `Your installment is due on ${dateLabel(i.dueDate)}`,
    message: `${formatRupees(i.amount + i.lateFee)} is due ${today ? "today" : `on ${dateLabel(i.dueDate)}`}: ${describe(i)}. Pay by bank transfer and upload the receipt on your order page.`,
    channels: ["email", "sms", "in_app"],
  });
  return true;
}

async function escalate(i: DueInstallment, stage: LateStage, now: Date): Promise<boolean> {
  const lateFee = Math.max(i.lateFee, stage.lateFeeTotal);
  const crossed = (n: number) => i.lateStage < n && stage.stage >= n;

  const claimed = await getPrisma().$transaction(async (tx) => {
    // Same lock as the pay route: a receipt being sent right now keeps the amount it was shown.
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${i.order.id} FOR UPDATE`;
    const { count } = await tx.installment.updateMany({
      where: { id: i.id, lateStage: i.lateStage, lateFee: i.lateFee, ...chaseable },
      data: {
        lateStage: stage.stage,
        lateFee,
        status: stage.stage === 4 ? "defaulted" : "late",
        ...(crossed(3) ? { legalNoticeFlaggedAt: now } : {}),
      },
    });
    if (count === 0) return false;
    if (stage.stage === 4) {
      await tx.blacklist.createMany({
        data: {
          userId: i.order.customerId,
          reason: "payment_default",
          notes: `Installment ${i.installmentNumber} of order ${orderReference(i.order.id)} is ${stage.daysLate}+ days late`,
        },
        skipDuplicates: true,
      });
    }
    return true;
  });
  if (!claimed) return false;

  const daysLate = daysBetween(i.dueDate, pakistanDate(now));
  await tellCustomer(i, stage, lateFee, daysLate);
  const guarantor = crossed(2) ? await tellGuarantor(i, lateFee, daysLate, now) : null;
  if (stage.stage >= 2) await alertAdmins(i, stage, lateFee, daysLate, guarantor);
  return true;
}

async function tellCustomer(i: DueInstallment, { stage }: LateStage, lateFee: number, daysLate: number) {
  const owed = formatRupees(i.amount + lateFee);
  const fee = formatRupees(lateFee);
  const how = "Pay by bank transfer and upload the receipt on your order page.";
  const nextFee = LATE_STAGES[1];
  const text = {
    1: {
      type: "payment_late",
      title: "Your installment is late",
      message: `Your payment of ${owed} is ${daysLate} days late: ${describe(i)}. ${how} A ${formatRupees(nextFee.lateFeeTotal)} late fee is added and your guarantor is contacted at ${nextFee.daysLate} days late.`,
    },
    2: {
      type: "late_fee_applied",
      title: "Late fee added to your installment",
      message: `Your payment is ${daysLate} days late: ${describe(i)}. Late fees are now ${fee}, so you owe ${owed}. We are also contacting your guarantor. ${how}`,
    },
    3: {
      type: "legal_notice",
      title: "Your installment is seriously late",
      message: `Your payment is ${daysLate} days late: ${describe(i)}. Late fees are now ${fee}, so you owe ${owed}. We may send a formal legal notice. ${how}`,
    },
    4: {
      type: "payment_late",
      title: "Your installment is in default",
      message: `Your payment is ${daysLate} days late and is now in default: ${describe(i)}. You owe ${owed} and can't place new orders. ${how}`,
    },
  } as const;
  await notify({ userId: i.order.customerId, ...text[stage], channels: ["email", "sms", "in_app"] });
}

/** Texts the guarantor once. Returns a line for the admin alert, so a failed SMS gets a phone call instead. */
async function tellGuarantor(i: DueInstallment, lateFee: number, daysLate: number, now: Date): Promise<string> {
  const { guarantor, fullName } = i.order.customer;
  if (!guarantor) return "There is no guarantor on file.";
  try {
    await getMessenger().sendSms({
      to: guarantor.phone,
      body: `QistTech: ${guarantor.fullName}, you are the guarantor for ${fullName}. Their installment of ${formatRupees(i.amount + lateFee)} (order ${orderReference(i.order.id)}) is ${daysLate} days late. Please ask them to pay.`,
    });
  } catch (err) {
    console.error(`Guarantor SMS for installment ${i.id} failed:`, err);
    return `The SMS to the guarantor failed. Please call ${guarantor.fullName} on ${guarantor.phone}.`;
  }
  await getPrisma().installment.update({ where: { id: i.id }, data: { guarantorContactedAt: now } });
  return `The guarantor, ${guarantor.fullName} (${guarantor.phone}), was sent an SMS.`;
}

async function alertAdmins(i: DueInstallment, { stage }: LateStage, lateFee: number, daysLate: number, guarantor: string | null) {
  const ref = orderReference(i.order.id);
  const { fullName, phone } = i.order.customer;
  const heading = { 1: "is late", 2: "is late, fee added", 3: "needs a legal-notice decision", 4: "has defaulted, customer blacklisted" }[stage];
  const message = [
    `${fullName} (${phone}) is ${daysLate} days late on installment ${i.installmentNumber} of ${i.order.installmentPlan}, order ${ref}.`,
    `Owed: ${formatRupees(i.amount + lateFee)}, including ${formatRupees(lateFee)} in late fees.`,
    guarantor,
  ]
    .filter(Boolean)
    .join(" ");
  const admins = await getPrisma().user.findMany({ where: { role: "admin" }, select: { id: true } });
  for (const { id } of admins) {
    await notify({ userId: id, type: "admin_escalation", title: `Order ${ref} ${heading}`, message, channels: ["email", "in_app"] });
  }
}
