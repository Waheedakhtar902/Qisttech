import type { ErrorRequestHandler, RequestHandler } from "express";
import type { ApiError } from "@qisttech/shared";
import { ZodError } from "zod";
import { HttpError } from "../lib/http-error.js";

export const notFound: RequestHandler = (req, res) => {
  const body: ApiError = {
    ok: false,
    error: { code: "not_found", message: `Route ${req.method} ${req.path} not found` },
  };
  res.status(404).json(body);
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    const body: ApiError = {
      ok: false,
      error: { code: err.code, message: err.message, details: err.details },
    };
    res.status(err.status).json(body);
    return;
  }

  if (err instanceof ZodError) {
    const body: ApiError = {
      ok: false,
      error: { code: "validation_error", message: "Invalid request", details: err.issues },
    };
    res.status(400).json(body);
    return;
  }

  // Malformed JSON body from express.json()
  if (err instanceof SyntaxError && "body" in err) {
    const body: ApiError = { ok: false, error: { code: "invalid_json", message: "Malformed JSON body" } };
    res.status(400).json(body);
    return;
  }

  console.error(err);
  const body: ApiError = { ok: false, error: { code: "internal_error", message: "Something went wrong" } };
  res.status(500).json(body);
};
