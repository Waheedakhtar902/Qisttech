import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import type { ClientApp, JwtPayload, Role } from "@qisttech/shared";
import { env } from "../config/env.js";
import { getKv } from "./kv.js";

export const ACCESS_TOKEN_TTL_SECONDS = 24 * 60 * 60; // 24h
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7d

const ISSUER = "qisttech-api";

function secrets() {
  if (!env.JWT_SECRET || !env.JWT_REFRESH_SECRET) {
    throw new Error("JWT_SECRET and JWT_REFRESH_SECRET must be set");
  }
  return { access: env.JWT_SECRET, refresh: env.JWT_REFRESH_SECRET };
}

export function signAccessToken(payload: JwtPayload): string {
  return jwt.sign(payload, secrets().access, {
    algorithm: "HS256",
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    issuer: ISSUER,
    audience: "access",
  });
}

export function verifyAccessToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, secrets().access, {
    algorithms: ["HS256"],
    issuer: ISSUER,
    audience: "access",
  });
  if (typeof decoded !== "object" || typeof decoded.userId !== "string" || typeof decoded.role !== "string") {
    throw new Error("Malformed access token");
  }
  return { userId: decoded.userId, role: decoded.role as Role, verified: decoded.verified === true };
}

interface RefreshClaims {
  userId: string;
  jti: string;
  app: ClientApp;
}

const sessionKey = (userId: string, jti: string) => `session:${userId}:${jti}`;

/** Issues a refresh token and records its session, so it can be revoked. */
export async function issueRefreshToken(userId: string, app: ClientApp): Promise<string> {
  const jti = randomUUID();
  await getKv().set(sessionKey(userId, jti), app, REFRESH_TOKEN_TTL_SECONDS);
  return jwt.sign({ userId, app }, secrets().refresh, {
    algorithm: "HS256",
    expiresIn: REFRESH_TOKEN_TTL_SECONDS,
    issuer: ISSUER,
    audience: "refresh",
    jwtid: jti,
  });
}

/**
 * Validates a refresh token and consumes its session (rotation: each refresh
 * token works once). Returns null if the token is invalid, expired or already used.
 */
export async function consumeRefreshToken(token: string, app: ClientApp): Promise<RefreshClaims | null> {
  let decoded: jwt.JwtPayload;
  try {
    const v = jwt.verify(token, secrets().refresh, { algorithms: ["HS256"], issuer: ISSUER, audience: "refresh" });
    if (typeof v !== "object") return null;
    decoded = v;
  } catch {
    return null;
  }
  const { userId, app: tokenApp, jti } = decoded as jwt.JwtPayload & { userId?: string; app?: string };
  if (typeof userId !== "string" || typeof jti !== "string" || tokenApp !== app) return null;

  const kv = getKv();
  const key = sessionKey(userId, jti);
  if ((await kv.get(key)) === null) return null;
  await kv.del(key);
  return { userId, jti, app };
}

/** Revokes one refresh token (logout). Ignores invalid tokens. */
export async function revokeRefreshToken(token: string): Promise<void> {
  const decoded = jwt.decode(token);
  if (decoded && typeof decoded === "object" && typeof decoded.userId === "string" && typeof decoded.jti === "string") {
    await getKv().del(sessionKey(decoded.userId, decoded.jti));
  }
}

/** Revokes every session of a user (e.g. account suspended). */
export async function revokeAllSessions(userId: string): Promise<void> {
  await getKv().delPrefix(`session:${userId}:`);
}
