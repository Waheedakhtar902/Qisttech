import request from "supertest";
import { describe, expect, it } from "vitest";
import { env } from "../../config/env.js";
import { createStaff, lastCode, loginAs, signUpStudent, studentSignup, useTestApp } from "../../test/setup.js";

const ctx = useTestApp();

const refreshCookie = (cookies: string[], app = "web") =>
  cookies.find((c) => c.startsWith(`qt_refresh_${app}=`))!.split(";")[0]!;

describe("student signup", () => {
  it("creates the account, normalises input, starts a session and sends both codes", async () => {
    const { session, cookies } = await signUpStudent(ctx);
    expect(session.user).toMatchObject({ email: "ayesha@example.com", role: "customer_student", verified: false });
    expect(session.accessToken).toBeTruthy();

    const cookie = cookies.find((c) => c.startsWith("qt_refresh_web="))!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Path=\/v1\/auth/);

    const user = await ctx.prisma.user.findUniqueOrThrow({ where: { email: "ayesha@example.com" }, include: { student: true } });
    expect(user.phone).toBe("+923001234567");
    expect(user.passwordHash).not.toContain("a-strong-password");
    expect(user.student?.universityEmail).toBe("ayesha@pu.edu.pk");

    expect(ctx.messenger.sms[0]?.to).toBe("+923001234567");
    expect(ctx.messenger.emails[0]?.to).toBe("ayesha@pu.edu.pk");
  });

  it("rejects a non-university email", async () => {
    const res = await request(ctx.app)
      .post("/v1/auth/signup/student")
      .send({ ...studentSignup, universityEmail: "ayesha@gmail.com" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("validation_error");
  });

  it.each([
    ["email", { phone: "03111111111", universityEmail: "other@pu.edu.pk" }, "email_taken"],
    ["phone", { email: "other@example.com", phone: "+92 300 1234567", universityEmail: "other@pu.edu.pk" }, "phone_taken"],
    ["university email", { email: "other@example.com", phone: "03111111111" }, "university_email_taken"],
  ])("rejects a duplicate %s", async (_label, overrides, code) => {
    await signUpStudent(ctx);
    const res = await request(ctx.app).post("/v1/auth/signup/student").send({ ...studentSignup, ...overrides });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe(code);
  });
});

describe("general public signup", () => {
  const body = { fullName: "Usman Tariq", email: "usman@example.com", phone: "03221234567", password: "another-password" };

  it("is closed while the flag is off", async () => {
    env.GENERAL_SIGNUP_ENABLED = false;
    const res = await request(ctx.app).post("/v1/auth/signup/customer").send(body);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("general_signup_disabled");
    const config = await request(ctx.app).get("/v1/auth/config");
    expect(config.body.data.generalSignupEnabled).toBe(false);
  });

  it("works when the flag is on", async () => {
    env.GENERAL_SIGNUP_ENABLED = true;
    try {
      const res = await request(ctx.app).post("/v1/auth/signup/customer").send(body);
      expect(res.status).toBe(201);
      expect(res.body.data.user.role).toBe("customer_general");
    } finally {
      env.GENERAL_SIGNUP_ENABLED = false;
    }
  });
});

describe("login", () => {
  it("signs a customer in on the web app", async () => {
    await signUpStudent(ctx);
    const res = await loginAs(ctx, "AYESHA@example.com", studentSignup.password, "web");
    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe("customer_student");
  });

  it("gives the same error for a wrong password and an unknown email", async () => {
    await signUpStudent(ctx);
    const wrong = await loginAs(ctx, studentSignup.email, "not-the-password", "web");
    const unknown = await loginAs(ctx, "nobody@example.com", "whatever-password", "web");
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error).toEqual(unknown.body.error);
  });

  it("keeps customers out of the portal and staff out of the web app", async () => {
    await signUpStudent(ctx);
    await createStaff(ctx, "admin", "admin@qisttech.test");
    expect((await loginAs(ctx, studentSignup.email, studentSignup.password, "portal")).body.error.code).toBe("wrong_app");
    expect((await loginAs(ctx, "admin@qisttech.test", "staff-password", "web")).body.error.code).toBe("wrong_app");
    expect((await loginAs(ctx, "admin@qisttech.test", "staff-password", "portal")).status).toBe(200);
  });

  it("blocks suspended partners", async () => {
    const partner = await createStaff(ctx, "partner", "partner@qisttech.test");
    expect((await loginAs(ctx, "partner@qisttech.test", "staff-password", "portal")).status).toBe(200);
    await ctx.prisma.partner.update({ where: { userId: partner.id }, data: { status: "suspended" } });
    const res = await loginAs(ctx, "partner@qisttech.test", "staff-password", "portal");
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("account_suspended");
  });

  it("rate-limits repeated failures (5 per 15 minutes)", async () => {
    for (let i = 0; i < 5; i++) {
      expect((await loginAs(ctx, "x@example.com", "wrong-password", "web")).status).toBe(401);
    }
    const res = await loginAs(ctx, "x@example.com", "wrong-password", "web");
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe("rate_limited");
  });
});

describe("refresh and logout", () => {
  it("rotates the refresh token: each one works once", async () => {
    const { cookies } = await signUpStudent(ctx);
    const first = refreshCookie(cookies);

    const res = await request(ctx.app).post("/v1/auth/refresh").set("Cookie", first).send({ app: "web" });
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
    const second = refreshCookie(res.headers["set-cookie"] as unknown as string[]);
    expect(second).not.toBe(first);

    const reused = await request(ctx.app).post("/v1/auth/refresh").set("Cookie", first).send({ app: "web" });
    expect(reused.status).toBe(401);

    expect((await request(ctx.app).post("/v1/auth/refresh").set("Cookie", second).send({ app: "web" })).status).toBe(200);
  });

  it("picks up approval on refresh", async () => {
    const { cookies } = await signUpStudent(ctx);
    await ctx.prisma.user.update({ where: { email: studentSignup.email }, data: { verificationStatus: "approved" } });
    const res = await request(ctx.app).post("/v1/auth/refresh").set("Cookie", refreshCookie(cookies)).send({ app: "web" });
    expect(res.body.data.user.verified).toBe(true);
  });

  it("does not accept the web cookie for the portal", async () => {
    const { cookies } = await signUpStudent(ctx);
    const res = await request(ctx.app)
      .post("/v1/auth/refresh")
      .set("Cookie", refreshCookie(cookies).replace("qt_refresh_web", "qt_refresh_portal"))
      .send({ app: "portal" });
    expect(res.status).toBe(401);
  });

  it("logout revokes the session", async () => {
    const { cookies } = await signUpStudent(ctx);
    const cookie = refreshCookie(cookies);
    expect((await request(ctx.app).post("/v1/auth/logout").set("Cookie", cookie).send({ app: "web" })).status).toBe(200);
    expect((await request(ctx.app).post("/v1/auth/refresh").set("Cookie", cookie).send({ app: "web" })).status).toBe(401);
  });
});

describe("one-time codes", () => {
  it("verifies the phone and university email", async () => {
    const { session } = await signUpStudent(ctx);
    const auth = { Authorization: `Bearer ${session.accessToken}` };

    const phone = await request(ctx.app).post("/v1/auth/verify-otp").set(auth).send({ channel: "phone", code: lastCode(ctx, "phone") });
    expect(phone.status).toBe(200);
    const email = await request(ctx.app)
      .post("/v1/auth/verify-otp")
      .set(auth)
      .send({ channel: "university_email", code: lastCode(ctx, "university_email") });
    expect(email.status).toBe(200);

    const user = await ctx.prisma.user.findUniqueOrThrow({ where: { email: studentSignup.email }, include: { student: true } });
    expect(user.phoneVerified).toBe(true);
    expect(user.student?.emailVerified).toBe(true);
  });

  it("rejects a wrong code and locks out after 5 attempts", async () => {
    const { session } = await signUpStudent(ctx);
    const auth = { Authorization: `Bearer ${session.accessToken}` };
    const right = lastCode(ctx, "phone");
    const wrong = right === "000000" ? "111111" : "000000";

    for (let i = 0; i < 5; i++) {
      const res = await request(ctx.app).post("/v1/auth/verify-otp").set(auth).send({ channel: "phone", code: wrong });
      expect(res.body.error.code).toBe("otp_invalid");
    }
    const locked = await request(ctx.app).post("/v1/auth/verify-otp").set(auth).send({ channel: "phone", code: right });
    expect(locked.status).toBe(429);
    expect(locked.body.error.code).toBe("otp_attempts");
  });

  it("enforces a cooldown between resends", async () => {
    const { session } = await signUpStudent(ctx);
    const res = await request(ctx.app)
      .post("/v1/auth/resend-otp")
      .set({ Authorization: `Bearer ${session.accessToken}` })
      .send({ channel: "phone" });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe("otp_cooldown");
  });

  it("requires a session", async () => {
    const res = await request(ctx.app).post("/v1/auth/verify-otp").send({ channel: "phone", code: "123456" });
    expect(res.status).toBe(401);
  });
});
