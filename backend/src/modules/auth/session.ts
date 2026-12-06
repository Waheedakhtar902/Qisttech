import type { Response } from "express";
import type { AuthSession, ClientApp, Role } from "@qisttech/shared";
import { env } from "../../config/env.js";
import { HttpError } from "../../lib/http-error.js";
import { REFRESH_TOKEN_TTL_SECONDS, issueRefreshToken, signAccessToken } from "../../lib/tokens.js";
import { isCustomerRole } from "../account/account.service.js";

/** Each frontend keeps its own refresh cookie, so signing into the portal never signs a customer out of the web app. */
export const refreshCookieName = (app: ClientApp) => `qt_refresh_${app}`;

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/v1/auth",
};

interface SessionUser {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  verificationStatus: string;
  partner?: { status: string } | null;
}

/** Which roles may sign in to which frontend. */
export function assertAppAllowsRole(app: ClientApp, role: Role) {
  const customer = isCustomerRole(role);
  if (app === "web" && !customer) {
    throw new HttpError(403, "wrong_app", "Admin and partner accounts sign in at the QistTech portal");
  }
  if (app === "portal" && customer) {
    throw new HttpError(403, "wrong_app", "Customer accounts sign in on the QistTech website");
  }
}

export function assertCanSignIn(user: SessionUser) {
  if (user.role === "partner" && user.partner?.status !== "active") {
    throw new HttpError(403, "account_suspended", "This partner account is not active. Contact QistTech.");
  }
}

/** Customers are verified once an admin approves them; staff accounts always are. */
export function isVerified(user: Pick<SessionUser, "role" | "verificationStatus">): boolean {
  return isCustomerRole(user.role) ? user.verificationStatus === "approved" : true;
}

/** Issues an access token (returned) and a refresh token (HttpOnly cookie). */
export async function startSession(res: Response, user: SessionUser, app: ClientApp): Promise<AuthSession> {
  const verified = isVerified(user);
  const accessToken = signAccessToken({ userId: user.id, role: user.role, verified });
  const refreshToken = await issueRefreshToken(user.id, app);
  res.cookie(refreshCookieName(app), refreshToken, { ...cookieOptions, maxAge: REFRESH_TOKEN_TTL_SECONDS * 1000 });
  return {
    accessToken,
    user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role, verified },
  };
}

export function clearSessionCookie(res: Response, app: ClientApp) {
  res.clearCookie(refreshCookieName(app), cookieOptions);
}
