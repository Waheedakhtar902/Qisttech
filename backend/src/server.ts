import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { isMessagingHour, runLatePaymentsJob } from "./modules/orders/late-payments.job.js";
import { expirePendingOrders } from "./modules/orders/order.service.js";

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.info(`QistTech API listening on http://localhost:${env.PORT}/v1 (${env.NODE_ENV})`);
});

// Cancel unpaid orders after their 48h window (BR-17). Every 10 minutes.
const expiryTimer = setInterval(() => {
  expirePendingOrders()
    .then((n) => n && console.info(`Cancelled ${n} unpaid order(s) past their 48h window`))
    .catch((err) => console.error("Order expiry job failed:", err));
}, 10 * 60 * 1000);

// Payment reminders, late fees and defaults. Hourly in the daytime; each step is applied once, so extra runs are harmless.
// Production only: a developer's machine may be connected to the live database, where it would charge real fees
// but only print the messages. In development use `pnpm --filter backend job:late-payments` (preview by default).
const latePaymentsTimer =
  env.NODE_ENV === "production"
    ? setInterval(() => {
        const now = new Date();
        if (!isMessagingHour(now)) return;
        runLatePaymentsJob(now)
          .then((r) => (r.reminders || r.escalations || r.failed) && console.info("Late-payments job:", r))
          .catch((err) => console.error("Late-payments job failed:", err));
      }, 60 * 60 * 1000)
    : undefined;

function shutdown(signal: string) {
  clearInterval(expiryTimer);
  clearInterval(latePaymentsTimer);
  console.info(`${signal} received, shutting down`);
  server.close(() => process.exit(0));
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
