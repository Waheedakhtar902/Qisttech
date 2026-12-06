import request from "supertest";
import { describe, expect, it } from "vitest";
import { PNG, createStaff, lastCode, loginAs, signUpStudent, useTestApp, type TestCtx } from "../../test/setup.js";

const ctx = useTestApp();

const guarantor = { fullName: "Tariq Malik", cnicNumber: "3520298765431", phone: "0321 7654321", relationship: "parent" };

async function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}

/** Takes a fresh student through every checklist step. Returns their auth header. */
async function completeChecklist(c: TestCtx) {
  const { session } = await signUpStudent(c);
  const auth = await bearer(session.accessToken);
  await request(c.app).post("/v1/auth/verify-otp").set(auth).send({ channel: "phone", code: lastCode(c, "phone") });
  await request(c.app)
    .post("/v1/auth/verify-otp")
    .set(auth)
    .send({ channel: "university_email", code: lastCode(c, "university_email") });
  await request(c.app).put("/v1/account/identity").set(auth).send({ cnicNumber: "35202-1234567-1" });
  for (const type of ["cnic_front", "cnic_back", "selfie", "student_id"]) {
    const res = await request(c.app).post(`/v1/account/documents/${type}`).set(auth).attach("file", PNG, "doc.png");
    expect(res.status).toBe(201);
  }
  await request(c.app).put("/v1/account/guarantor").set(auth).send(guarantor);
  return { auth, userId: session.user.id };
}

async function adminAuth(c: TestCtx) {
  await createStaff(c, "admin", "admin@qisttech.test");
  const res = await loginAs(c, "admin@qisttech.test", "staff-password", "portal");
  return bearer(res.body.data.accessToken);
}

describe("customer verification checklist", () => {
  it("starts with every step open and cannot be submitted", async () => {
    const { session } = await signUpStudent(ctx);
    const res = await request(ctx.app).get("/v1/account/me").set(await bearer(session.accessToken));
    expect(res.status).toBe(200);
    expect(res.body.data.checklist.map((i: { key: string }) => i.key)).toEqual([
      "phone",
      "university_email",
      "cnic_number",
      "cnic_front",
      "cnic_back",
      "selfie",
      "student_id",
      "guarantor",
    ]);
    expect(res.body.data.canSubmit).toBe(false);

    const submit = await request(ctx.app).post("/v1/account/verification/submit").set(await bearer(session.accessToken));
    expect(submit.status).toBe(400);
    expect(submit.body.error.code).toBe("incomplete");
  });

  it("can be submitted once complete, then locks editing", async () => {
    const { auth } = await completeChecklist(ctx);
    const me = await request(ctx.app).get("/v1/account/me").set(auth);
    expect(me.body.data.canSubmit).toBe(true);
    expect(me.body.data.cnicNumber).toBe("35202-1234567-1");
    expect(me.body.data.guarantor.phone).toBe("+923217654321");

    const submit = await request(ctx.app).post("/v1/account/verification/submit").set(auth);
    expect(submit.status).toBe(200);
    expect(submit.body.data.verificationSubmittedAt).toBeTruthy();
    expect(submit.body.data.editable).toBe(false);

    const edit = await request(ctx.app).put("/v1/account/identity").set(auth).send({ cnicNumber: "35202-1111111-1" });
    expect(edit.status).toBe(409);
    expect(edit.body.error.code).toBe("not_editable");
  });

  it("rejects files that are not images, whatever their name", async () => {
    const { session } = await signUpStudent(ctx);
    const res = await request(ctx.app)
      .post("/v1/account/documents/selfie")
      .set(await bearer(session.accessToken))
      .attach("file", Buffer.from("%PDF-1.4 not an image"), { filename: "selfie.png", contentType: "image/png" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("invalid_upload");
  });

  it("does not let the customer be their own guarantor", async () => {
    const { session } = await signUpStudent(ctx);
    const auth = await bearer(session.accessToken);
    await request(ctx.app).put("/v1/account/identity").set(auth).send({ cnicNumber: "35202-1234567-1" });
    const res = await request(ctx.app).put("/v1/account/guarantor").set(auth).send({ ...guarantor, cnicNumber: "35202-1234567-1" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("guarantor_is_self");
  });

  it("rejects a CNIC already used by another account", async () => {
    const a = await signUpStudent(ctx);
    await request(ctx.app).put("/v1/account/identity").set(await bearer(a.session.accessToken)).send({ cnicNumber: "35202-1234567-1" });
    const b = await signUpStudent(ctx, { email: "b@example.com", phone: "03119998888", universityEmail: "b@pu.edu.pk" });
    const res = await request(ctx.app)
      .put("/v1/account/identity")
      .set(await bearer(b.session.accessToken))
      .send({ cnicNumber: "3520212345671" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("cnic_taken");
  });
});

describe("admin verification queue", () => {
  it("only admins can use it", async () => {
    const { session } = await signUpStudent(ctx);
    expect((await request(ctx.app).get("/v1/admin/verification/queue")).status).toBe(401);
    const asCustomer = await request(ctx.app).get("/v1/admin/verification/queue").set(await bearer(session.accessToken));
    expect(asCustomer.status).toBe(403);

    await createStaff(ctx, "partner", "partner@qisttech.test");
    const partner = await loginAs(ctx, "partner@qisttech.test", "staff-password", "portal");
    const asPartner = await request(ctx.app)
      .get("/v1/admin/verification/queue")
      .set(await bearer(partner.body.data.accessToken));
    expect(asPartner.status).toBe(403);
  });

  it("lists only submitted customers, and shows documents as signed links", async () => {
    await signUpStudent(ctx, { email: "draft@example.com", phone: "03001110000", universityEmail: "draft@pu.edu.pk" });
    const { auth, userId } = await completeChecklist(ctx);
    await request(ctx.app).post("/v1/account/verification/submit").set(auth);

    const admin = await adminAuth(ctx);
    const queue = await request(ctx.app).get("/v1/admin/verification/queue").set(admin);
    expect(queue.body.data).toHaveLength(1);
    expect(queue.body.data[0]).toMatchObject({ id: userId, universityName: "University of the Punjab" });

    const detail = await request(ctx.app).get(`/v1/admin/verification/${userId}`).set(admin);
    expect(detail.status).toBe(200);
    expect(detail.headers["cache-control"]).toBe("no-store");
    expect(Object.keys(detail.body.data.documents).toSorted()).toEqual(["cnic_back", "cnic_front", "selfie", "student_id"]);
    expect(detail.body.data.documents.selfie).toMatch(/signed=1/);
    expect(detail.body.data.student.emailVerified).toBe(true);
  });

  it("approval verifies the customer and notifies them", async () => {
    const { auth, userId } = await completeChecklist(ctx);
    await request(ctx.app).post("/v1/account/verification/submit").set(auth);
    const admin = await adminAuth(ctx);
    ctx.messenger.clear();

    const res = await request(ctx.app).put(`/v1/admin/verification/${userId}/approve`).set(admin);
    expect(res.status).toBe(200);

    const user = await ctx.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(user.verificationStatus).toBe("approved");
    expect(user.verifiedBy).toBeTruthy();
    const notes = await ctx.prisma.notification.findMany({ where: { userId } });
    expect(notes.map((n) => n.channel).toSorted()).toEqual(["email", "in_app", "sms"]);
    expect(notes.every((n) => n.sent)).toBe(true);
    expect(ctx.messenger.emails.at(-1)?.subject).toMatch(/verified/i);

    expect((await request(ctx.app).get("/v1/admin/verification/queue").set(admin)).body.data).toHaveLength(0);
    expect((await request(ctx.app).put(`/v1/admin/verification/${userId}/approve`).set(admin)).status).toBe(409);
  });

  it("rejection needs a reason, and lets the customer fix and resubmit", async () => {
    const { auth, userId } = await completeChecklist(ctx);
    await request(ctx.app).post("/v1/account/verification/submit").set(auth);
    const admin = await adminAuth(ctx);

    expect((await request(ctx.app).put(`/v1/admin/verification/${userId}/reject`).set(admin).send({})).status).toBe(400);
    const res = await request(ctx.app)
      .put(`/v1/admin/verification/${userId}/reject`)
      .set(admin)
      .send({ reason: "CNIC photo is blurry." });
    expect(res.status).toBe(200);

    const me = await request(ctx.app).get("/v1/account/me").set(auth);
    expect(me.body.data).toMatchObject({ verificationStatus: "rejected", rejectionReason: "CNIC photo is blurry.", editable: true });
    expect(ctx.messenger.sms.at(-1)?.body).toContain("CNIC photo is blurry.");

    const reupload = await request(ctx.app).post("/v1/account/documents/cnic_front").set(auth).attach("file", PNG, "new.png");
    expect(reupload.status).toBe(201);
    const resubmit = await request(ctx.app).post("/v1/account/verification/submit").set(auth);
    expect(resubmit.body.data).toMatchObject({ verificationStatus: "pending", rejectionReason: null });
    expect((await request(ctx.app).get("/v1/admin/verification/queue").set(admin)).body.data).toHaveLength(1);
  });
});
