import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { expirePendingOrders } from "./modules/orders/order.service.js";

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.info(`QistTech API listening on http://localhost:${env.PORT}/v1 (${env.NODE_ENV})`);
});

// Cancel unpaid orders after their 48h window (BR-17). Every 10 minutes; a Phase 4 scheduler replaces this.
const expiryTimer = setInterval(() => {
  expirePendingOrders()
    .then((n) => n && console.info(`Cancelled ${n} unpaid order(s) past their 48h window`))
    .catch((err) => console.error("Order expiry job failed:", err));
}, 10 * 60 * 1000);

function shutdown(signal: string) {
  clearInterval(expiryTimer);
  console.info(`${signal} received, shutting down`);
  server.close(() => process.exit(0));
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
