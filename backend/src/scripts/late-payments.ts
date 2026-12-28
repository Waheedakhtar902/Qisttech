/**
 * Reminders, late fees and defaults, by hand. In production the API runs this itself every hour.
 *
 *   pnpm --filter backend job:late-payments                        # preview only: changes and sends nothing
 *   pnpm --filter backend job:late-payments -- --date 2027-01-28   # preview as if it were that day
 *   pnpm --filter backend job:late-payments -- --apply             # really charge fees and send messages (production or a local database)
 */
import { parseArgs } from "node:util";
import { orderReference } from "@qisttech/shared";
import { env } from "../config/env.js";
import { getPrisma } from "../lib/prisma.js";
import { findDueActions, runLatePaymentsJob } from "../modules/orders/late-payments.job.js";

const args = process.argv.slice(2).filter((a) => a !== "--");
const { values } = parseArgs({ args, options: { date: { type: "string" }, apply: { type: "boolean", default: false } } });

if (values.date && values.apply) throw new Error("--date is for previews only; it can't be combined with --apply");
const now = values.date ? new Date(`${values.date}T12:00:00+05:00`) : new Date();
if (Number.isNaN(now.getTime())) throw new Error("--date must look like 2027-01-28");

if (values.apply) {
  // Outside production, messages may only be printed: don't charge fees on a real database that nobody is told about.
  const host = new URL(env.DATABASE_URL ?? "postgresql://unset").hostname;
  if (env.NODE_ENV !== "production" && !["localhost", "127.0.0.1"].includes(host)) {
    throw new Error("--apply needs NODE_ENV=production, or a local database (pnpm --filter backend db:local)");
  }
  console.info(await runLatePaymentsJob(now));
} else {
  const due = await findDueActions(now);
  for (const { installment: i, action } of due) {
    const what = action.kind === "reminder" ? "reminder" : `stage ${action.stage.stage} (${action.stage.action}), late fee total Rs. ${action.stage.lateFeeTotal}`;
    console.info(`${orderReference(i.order.id)} installment ${i.installmentNumber}, due ${i.dueDate.toISOString().slice(0, 10)}: ${what}`);
  }
  console.info(`Preview: ${due.length} installment(s) need action. Nothing was changed or sent.`);
}
await getPrisma().$disconnect();
