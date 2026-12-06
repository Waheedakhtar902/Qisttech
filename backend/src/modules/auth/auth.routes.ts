import { Router, type Router as ExpressRouter } from "express";
import {
  generalSignupSchema,
  loginSchema,
  refreshSchema,
  resendOtpSchema,
  studentSignupSchema,
  verifyOtpSchema,
  type ApiSuccess,
  type AuthSession,
} from "@qisttech/shared";
import { env } from "../../config/env.js";
import { HttpError } from "../../lib/http-error.js";
import { verifyOtp } from "../../lib/otp.js";
import { hashPassword, verifyAgainstDummy, verifyPassword } from "../../lib/password.js";
import { isUniqueViolation } from "../../lib/prisma-errors.js";
import { getPrisma } from "../../lib/prisma.js";
import { consumeRefreshToken, revokeRefreshToken } from "../../lib/tokens.js";
import { authOf, requireAuth, requireCustomer } from "../../middleware/auth.js";
import { loginLimiter, signupLimiter } from "../../middleware/rate-limit.js";
import { body } from "../../middleware/validate.js";
import { sendOtp, trySendOtp } from "./otp-delivery.js";
import {
  assertAppAllowsRole,
  assertCanSignIn,
  clearSessionCookie,
  refreshCookieName,
  startSession,
} from "./session.js";

export const authRouter: ExpressRouter = Router();

const ok = <T>(data: T): ApiSuccess<T> => ({ ok: true, data });

/** 409 with a field-specific message if email/phone (or university email) is taken. */
async function assertAvailable(email: string, phone: string, universityEmail?: string) {
  const prisma = getPrisma();
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { phone }] },
    select: { email: true },
  });
  if (existing) {
    const field = existing.email === email ? "email" : "phone";
    throw new HttpError(409, `${field}_taken`, `An account with this ${field === "email" ? "email" : "phone number"} already exists`, {
      field,
    });
  }
  if (universityEmail && (await prisma.student.findUnique({ where: { universityEmail }, select: { id: true } }))) {
    throw new HttpError(409, "university_email_taken", "This university email is already registered", {
      field: "universityEmail",
    });
  }
}

const conflict = () => new HttpError(409, "account_exists", "An account with these details already exists");

// POST /v1/auth/signup/student
authRouter.post("/signup/student", signupLimiter, async (req, res) => {
  const input = body(req, studentSignupSchema);
  await assertAvailable(input.email, input.phone, input.universityEmail);

  let user;
  try {
    user = await getPrisma().user.create({
      data: {
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        passwordHash: await hashPassword(input.password),
        role: "customer_student",
        student: {
          create: {
            universityName: input.universityName,
            universityEmail: input.universityEmail,
            program: input.program || null,
            semester: input.semester || null,
            // universityIdUrl is uploaded later from the verification page
          },
        },
      },
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw conflict();
    throw err;
  }

  await trySendOtp("phone", user.phone);
  await trySendOtp("university_email", input.universityEmail);
  res.status(201).json(ok<AuthSession>(await startSession(res, user, "web")));
});

// POST /v1/auth/signup/customer (general public — behind GENERAL_SIGNUP_ENABLED)
authRouter.post("/signup/customer", signupLimiter, async (req, res) => {
  if (!env.GENERAL_SIGNUP_ENABLED) {
    throw new HttpError(403, "general_signup_disabled", "QistTech is open to students only for now");
  }
  const input = body(req, generalSignupSchema);
  await assertAvailable(input.email, input.phone);

  let user;
  try {
    user = await getPrisma().user.create({
      data: {
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        passwordHash: await hashPassword(input.password),
        role: "customer_general",
      },
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw conflict();
    throw err;
  }

  await trySendOtp("phone", user.phone);
  res.status(201).json(ok<AuthSession>(await startSession(res, user, "web")));
});

// GET /v1/auth/config — public settings the signup pages need
authRouter.get("/config", (_req, res) => {
  res.json(ok({ generalSignupEnabled: env.GENERAL_SIGNUP_ENABLED }));
});

// POST /v1/auth/login
authRouter.post("/login", loginLimiter, async (req, res) => {
  const { email, password, app } = body(req, loginSchema);
  const user = await getPrisma().user.findUnique({ where: { email }, include: { partner: true } });

  const valid = user ? await verifyPassword(password, user.passwordHash) : await verifyAgainstDummy(password);
  if (!user || !valid) {
    throw new HttpError(401, "invalid_credentials", "Email or password is incorrect");
  }
  assertAppAllowsRole(app, user.role);
  assertCanSignIn(user);

  res.json(ok<AuthSession>(await startSession(res, user, app)));
});

// POST /v1/auth/refresh — rotates the refresh cookie and returns a new access token
authRouter.post("/refresh", async (req, res) => {
  const { app } = body(req, refreshSchema);
  const token: unknown = req.cookies?.[refreshCookieName(app)];
  const claims = typeof token === "string" ? await consumeRefreshToken(token, app) : null;
  if (!claims) {
    clearSessionCookie(res, app);
    throw new HttpError(401, "invalid_session", "Your session has expired. Sign in again.");
  }

  const user = await getPrisma().user.findUnique({ where: { id: claims.userId }, include: { partner: true } });
  if (!user) {
    clearSessionCookie(res, app);
    throw new HttpError(401, "invalid_session", "Your session has expired. Sign in again.");
  }
  assertAppAllowsRole(app, user.role);
  assertCanSignIn(user);

  // Re-reads the user, so a newly approved customer gets `verified: true` here.
  res.json(ok<AuthSession>(await startSession(res, user, app)));
});

// POST /v1/auth/logout
authRouter.post("/logout", async (req, res) => {
  const { app } = body(req, refreshSchema);
  const token: unknown = req.cookies?.[refreshCookieName(app)];
  if (typeof token === "string") await revokeRefreshToken(token);
  clearSessionCookie(res, app);
  res.json(ok({ loggedOut: true }));
});

/** The phone number or university email a code is sent to. */
async function otpTarget(userId: string, channel: "phone" | "university_email") {
  const user = await getPrisma().user.findUnique({ where: { id: userId }, include: { student: true } });
  if (!user) throw new HttpError(404, "not_found", "Account not found");
  if (channel === "phone") {
    return { user, target: user.phone, alreadyVerified: user.phoneVerified };
  }
  if (!user.student) {
    throw new HttpError(400, "not_a_student", "Only student accounts have a university email to verify");
  }
  return { user, target: user.student.universityEmail, alreadyVerified: user.student.emailVerified };
}

// POST /v1/auth/verify-otp
authRouter.post("/verify-otp", requireAuth, requireCustomer, async (req, res) => {
  const { channel, code } = body(req, verifyOtpSchema);
  const { user, target, alreadyVerified } = await otpTarget(authOf(req).userId, channel);
  if (!alreadyVerified) {
    await verifyOtp(channel, target, code);
    if (channel === "phone") {
      await getPrisma().user.update({ where: { id: user.id }, data: { phoneVerified: true } });
    } else {
      await getPrisma().student.update({ where: { userId: user.id }, data: { emailVerified: true } });
    }
  }
  res.json(ok({ channel, verified: true }));
});

// POST /v1/auth/resend-otp
authRouter.post("/resend-otp", requireAuth, requireCustomer, async (req, res) => {
  const { channel } = body(req, resendOtpSchema);
  const { target, alreadyVerified } = await otpTarget(authOf(req).userId, channel);
  if (alreadyVerified) throw new HttpError(409, "already_verified", "This is already verified");
  await sendOtp(channel, target);
  res.json(ok({ channel, sent: true }));
});
