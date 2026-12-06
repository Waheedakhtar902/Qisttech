import { Router, type Router as ExpressRouter } from "express";
import type { ApiSuccess } from "@qisttech/shared";

export const healthRouter: ExpressRouter = Router();

healthRouter.get("/", (_req, res) => {
  const body: ApiSuccess<{ status: "ok"; time: string }> = {
    ok: true,
    data: { status: "ok", time: new Date().toISOString() },
  };
  res.json(body);
});
