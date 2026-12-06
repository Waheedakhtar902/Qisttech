import { rateLimit, type Options, type Store } from "express-rate-limit";
import type { ApiError } from "@qisttech/shared";
import { getKv } from "../lib/kv.js";

/** express-rate-limit store backed by our KV store (Redis in production), so limits hold across instances. */
class KvRateLimitStore implements Store {
  private windowSeconds = 15 * 60;
  prefix: string;

  constructor(prefix: string) {
    this.prefix = prefix;
  }

  init(options: Options) {
    this.windowSeconds = Math.ceil(options.windowMs / 1000);
  }

  async increment(key: string) {
    const { value, resetInMs } = await getKv().incr(this.prefix + key, this.windowSeconds);
    return { totalHits: value, resetTime: new Date(Date.now() + resetInMs) };
  }

  async decrement(key: string) {
    // Rarely used (skipSuccessfulRequests). Approximate by re-reading; counters only need to be close.
    const kv = getKv();
    const current = Number((await kv.get(this.prefix + key)) ?? "0");
    if (current > 0) await kv.set(this.prefix + key, String(current - 1), this.windowSeconds);
  }

  async resetKey(key: string) {
    await getKv().del(this.prefix + key);
  }
}

const tooMany: ApiError = {
  ok: false,
  error: { code: "rate_limited", message: "Too many attempts. Please try again in 15 minutes." },
};

/** NFR-09: at most 5 failed login attempts per 15 minutes per IP. */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  store: new KvRateLimitStore("rate:auth:login:"),
  message: tooMany,
});

/** Signups per IP. Looser than login: several students may share one campus network. */
export const signupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  store: new KvRateLimitStore("rate:auth:signup:"),
  message: tooMany,
});
