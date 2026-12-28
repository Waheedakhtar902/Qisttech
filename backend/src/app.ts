import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { requireAuth, requireRole, requireVerifiedCustomer } from "./middleware/auth.js";
import { errorHandler, notFound } from "./middleware/error-handler.js";
import { accountRouter } from "./modules/account/account.routes.js";
import { summaryRouter } from "./modules/admin/summary.routes.js";
import { verificationRouter } from "./modules/admin/verification.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { contactRouter } from "./modules/contact/contact.routes.js";
import { adminInstallmentsRouter } from "./modules/orders/admin-installments.routes.js";
import { adminOrdersRouter, adminPaymentsRouter } from "./modules/orders/admin-orders.routes.js";
import { customerOrdersRouter } from "./modules/orders/customer-orders.routes.js";
import { adminProductsRouter } from "./modules/products/admin-products.routes.js";
import { catalogRouter } from "./modules/products/catalog.routes.js";
import { partnerRouter } from "./modules/products/partner-products.routes.js";
import { filesRouter } from "./routes/files.js";
import { healthRouter } from "./routes/health.js";

export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1); // behind Railway/Render proxy — needed for per-IP rate limiting

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS, credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  const v1 = express.Router();
  v1.use("/health", healthRouter);
  v1.use("/auth", authRouter);
  v1.use("/account", accountRouter);
  v1.use("/files", filesRouter);
  v1.use("/catalog", catalogRouter);
  v1.use("/contact", contactRouter);

  const admin = express.Router();
  admin.use(requireAuth, requireRole("admin"));
  admin.use("/summary", summaryRouter);
  admin.use("/verification", verificationRouter);
  admin.use("/products", adminProductsRouter);
  admin.use("/orders", adminOrdersRouter);
  admin.use("/payments", adminPaymentsRouter);
  admin.use("/installments", adminInstallmentsRouter);
  v1.use("/admin", admin);

  const partner = express.Router();
  partner.use(requireAuth, requireRole("partner"));
  partner.use(partnerRouter);
  v1.use("/partner", partner);

  const customer = express.Router();
  customer.use(requireAuth, requireVerifiedCustomer);
  customer.use(customerOrdersRouter);
  v1.use("/customer", customer);
  app.use("/v1", v1);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
