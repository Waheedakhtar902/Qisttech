import type { NextFunction, Request, RequestHandler, Response } from "express";
import { CUSTOMER_ROLES, type JwtPayload, type Role } from "@qisttech/shared";
import { HttpError } from "../lib/http-error.js";
import { verifyAccessToken } from "../lib/tokens.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Set by requireAuth. */
      auth?: JwtPayload;
    }
  }
}

/** Requires a valid `Authorization: Bearer <access token>` header. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  if (!token) throw new HttpError(401, "unauthenticated", "Sign in to continue");
  try {
    req.auth = verifyAccessToken(token);
  } catch {
    throw new HttpError(401, "invalid_token", "Your session has expired. Sign in again.");
  }
  next();
};

/** Requires one of the given roles. Use after requireAuth. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      throw new HttpError(403, "forbidden", "You do not have access to this");
    }
    next();
  };
}

/** Customers only (verified or not) — for /account routes used during signup. */
export const requireCustomer: RequestHandler = requireRole(...CUSTOMER_ROLES);

/** Verified customers only — for /customer routes (ordering etc.). */
export const requireVerifiedCustomer: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
  requireCustomer(req, res, () => {
    if (!req.auth?.verified) {
      throw new HttpError(403, "not_verified", "Your account must be verified first");
    }
    next();
  });
};

/** The authenticated user. Only call in handlers behind requireAuth. */
export function authOf(req: Request): JwtPayload {
  if (!req.auth) throw new HttpError(401, "unauthenticated", "Sign in to continue");
  return req.auth;
}
