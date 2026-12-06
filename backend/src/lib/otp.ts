import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { OtpChannel } from "@qisttech/shared";
import { env } from "../config/env.js";
import { HttpError } from "./http-error.js";
import { getKv } from "./kv.js";

export const OTP_TTL_SECONDS = 5 * 60;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const OTP_MAX_SENDS_PER_HOUR = 5;

// Key patterns match docs/database.md "Redis Usage" (otp:phone:{phone}, otp:email:{email}).
const codeKey = (channel: OtpChannel, target: string) =>
  `otp:${channel === "phone" ? "phone" : "email"}:${target}`;
const attemptsKey = (channel: OtpChannel, target: string) => `${codeKey(channel, target)}:attempts`;
const cooldownKey = (channel: OtpChannel, target: string) => `${codeKey(channel, target)}:cooldown`;
const hourlyKey = (channel: OtpChannel, target: string) => `${codeKey(channel, target)}:hourly`;

// Codes are stored as an HMAC, never in plain text.
function hashCode(target: string, code: string) {
  return createHmac("sha256", `${env.JWT_SECRET ?? "test"}:otp`).update(`${target}:${code}`).digest("hex");
}

/**
 * Creates a new code for target and returns it so the caller can send it.
 * Enforces a 60s cooldown and at most 5 codes per hour per target.
 */
export async function createOtp(channel: OtpChannel, target: string): Promise<string> {
  const kv = getKv();
  if (await kv.get(cooldownKey(channel, target))) {
    throw new HttpError(429, "otp_cooldown", `Please wait ${OTP_RESEND_COOLDOWN_SECONDS} seconds before requesting another code`);
  }
  const { value: sends } = await kv.incr(hourlyKey(channel, target), 60 * 60);
  if (sends > OTP_MAX_SENDS_PER_HOUR) {
    throw new HttpError(429, "otp_limit", "Too many codes requested. Try again in an hour.");
  }

  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  await kv.set(codeKey(channel, target), hashCode(target, code), OTP_TTL_SECONDS);
  await kv.del(attemptsKey(channel, target));
  await kv.set(cooldownKey(channel, target), "1", OTP_RESEND_COOLDOWN_SECONDS);
  return code;
}

/** Checks a code. Throws on a wrong, expired or over-attempted code; deletes it on success. */
export async function verifyOtp(channel: OtpChannel, target: string, code: string): Promise<void> {
  const kv = getKv();
  const stored = await kv.get(codeKey(channel, target));
  if (!stored) {
    throw new HttpError(400, "otp_expired", "This code has expired. Request a new one.");
  }

  const { value: attempts } = await kv.incr(attemptsKey(channel, target), OTP_TTL_SECONDS);
  if (attempts > OTP_MAX_ATTEMPTS) {
    await kv.del(codeKey(channel, target));
    throw new HttpError(429, "otp_attempts", "Too many wrong attempts. Request a new code.");
  }

  const expected = Buffer.from(stored, "hex");
  const actual = Buffer.from(hashCode(target, code), "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw new HttpError(400, "otp_invalid", "That code is not correct.");
  }

  await kv.del(codeKey(channel, target));
  await kv.del(attemptsKey(channel, target));
}
