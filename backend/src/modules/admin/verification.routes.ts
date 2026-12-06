import { Router, type Router as ExpressRouter } from "express";
import {
  rejectVerificationSchema,
  type ApiSuccess,
  type DocumentType,
  type VerificationDetail,
  type VerificationQueueItem,
} from "@qisttech/shared";
import { HttpError } from "../../lib/http-error.js";
import { notify } from "../../lib/notify.js";
import { getPrisma } from "../../lib/prisma.js";
import { getStorage } from "../../lib/storage.js";
import { authOf } from "../../middleware/auth.js";
import { body } from "../../middleware/validate.js";

/** /v1/admin/verification — mounted behind requireAuth + requireRole("admin"). */
export const verificationRouter: ExpressRouter = Router();

const ok = <T>(data: T): ApiSuccess<T> => ({ ok: true, data });

const customerRoles = ["customer_student", "customer_general"] as const;

// GET /v1/admin/verification/queue — submitted, awaiting review, oldest first
verificationRouter.get("/queue", async (_req, res) => {
  const users = await getPrisma().user.findMany({
    where: { role: { in: [...customerRoles] }, verificationStatus: "pending", verificationSubmittedAt: { not: null } },
    orderBy: { verificationSubmittedAt: "asc" },
    include: { student: { select: { universityName: true } } },
  });
  const items: VerificationQueueItem[] = users.map((u) => ({
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    role: u.role,
    universityName: u.student?.universityName ?? null,
    submittedAt: u.verificationSubmittedAt!.toISOString(),
  }));
  res.json(ok(items));
});

async function loadCustomer(userId: string) {
  const user = await getPrisma().user.findFirst({
    where: { id: userId, role: { in: [...customerRoles] } },
    include: { student: true, guarantor: true },
  });
  if (!user) throw new HttpError(404, "not_found", "Customer not found");
  return user;
}

// GET /v1/admin/verification/:userId — full details with short-lived document links
verificationRouter.get("/:userId", async (req, res) => {
  const user = await loadCustomer(req.params.userId);
  const storage = getStorage();
  const keys: Partial<Record<DocumentType, string | null | undefined>> = {
    cnic_front: user.cnicFrontUrl,
    cnic_back: user.cnicBackUrl,
    selfie: user.selfieUrl,
    student_id: user.student?.universityIdUrl,
  };
  const documents: VerificationDetail["documents"] = {};
  for (const [type, key] of Object.entries(keys) as [DocumentType, string | null | undefined][]) {
    if (key) documents[type] = await storage.signedUrl(key);
  }

  const detail: VerificationDetail = {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    universityName: user.student?.universityName ?? null,
    submittedAt: user.verificationSubmittedAt?.toISOString() ?? "",
    cnicNumber: user.cnicNumber,
    verificationStatus: user.verificationStatus,
    phoneVerified: user.phoneVerified,
    student: user.student
      ? {
          universityName: user.student.universityName,
          universityEmail: user.student.universityEmail,
          program: user.student.program,
          semester: user.student.semester,
          emailVerified: user.student.emailVerified,
        }
      : null,
    guarantor: user.guarantor
      ? {
          fullName: user.guarantor.fullName,
          cnicNumber: user.guarantor.cnicNumber,
          phone: user.guarantor.phone,
          relationship: user.guarantor.relationship,
        }
      : null,
    documents,
  };
  res.setHeader("Cache-Control", "no-store");
  res.json(ok(detail));
});

/** Only submitted, pending accounts can be decided. */
function assertReviewable(user: Awaited<ReturnType<typeof loadCustomer>>) {
  if (user.verificationStatus !== "pending" || !user.verificationSubmittedAt) {
    throw new HttpError(409, "not_reviewable", "This customer has not submitted their details for review");
  }
}

// PUT /v1/admin/verification/:userId/approve
verificationRouter.put("/:userId/approve", async (req, res) => {
  const user = await loadCustomer(req.params.userId);
  assertReviewable(user);
  await getPrisma().user.update({
    where: { id: user.id },
    data: { verificationStatus: "approved", rejectionReason: null, verifiedBy: authOf(req).userId, verifiedAt: new Date() },
  });
  await notify({
    userId: user.id,
    type: "verification_approved",
    title: "Your QistTech account is verified",
    message: "Your account has been verified. You can now order on 3 or 6 month installments.",
    channels: ["email", "sms", "in_app"],
  });
  res.json(ok({ id: user.id, verificationStatus: "approved" as const }));
});

// PUT /v1/admin/verification/:userId/reject
verificationRouter.put("/:userId/reject", async (req, res) => {
  const { reason } = body(req, rejectVerificationSchema);
  const user = await loadCustomer(req.params.userId);
  assertReviewable(user);
  await getPrisma().user.update({
    where: { id: user.id },
    // Clearing the submission lets the customer fix their details and submit again.
    data: {
      verificationStatus: "rejected",
      rejectionReason: reason,
      verificationSubmittedAt: null,
      verifiedBy: authOf(req).userId,
      verifiedAt: new Date(),
    },
  });
  await notify({
    userId: user.id,
    type: "verification_rejected",
    title: "We couldn't verify your QistTech account",
    message: `We couldn't verify your account: ${reason} Please update your details and submit again.`,
    channels: ["email", "sms", "in_app"],
  });
  res.json(ok({ id: user.id, verificationStatus: "rejected" as const }));
});
