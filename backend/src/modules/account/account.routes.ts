import { Router, type Router as ExpressRouter } from "express";
import {
  DOCUMENT_TYPES,
  guarantorSchema,
  identitySchema,
  type AccountMe,
  type ApiSuccess,
  type DocumentType,
} from "@qisttech/shared";
import { HttpError } from "../../lib/http-error.js";
import { isUniqueViolation } from "../../lib/prisma-errors.js";
import { getPrisma } from "../../lib/prisma.js";
import { getStorage } from "../../lib/storage.js";
import { authOf, requireAuth, requireCustomer } from "../../middleware/auth.js";
import { singleImageUpload } from "../../middleware/upload.js";
import { body } from "../../middleware/validate.js";
import { buildChecklist, getAccount, loadEditableCustomer } from "./account.service.js";

/**
 * /v1/account — the signed-in user's own account. Open to customers whether or not
 * they are verified yet (this is where they get verified). GET /me works for every role.
 */
export const accountRouter: ExpressRouter = Router();

const ok = <T>(data: T): ApiSuccess<T> => ({ ok: true, data });

accountRouter.use(requireAuth);

// GET /v1/account/me
accountRouter.get("/me", async (req, res) => {
  res.json(ok<AccountMe>(await getAccount(authOf(req).userId)));
});

// Everything below is customer-only.
accountRouter.use(requireCustomer);

// PUT /v1/account/identity — CNIC number
accountRouter.put("/identity", async (req, res) => {
  const { cnicNumber } = body(req, identitySchema);
  const user = await loadEditableCustomer(authOf(req).userId);
  try {
    await getPrisma().user.update({ where: { id: user.id }, data: { cnicNumber } });
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new HttpError(409, "cnic_taken", "This CNIC is already registered to another account", {
        field: "cnicNumber",
      });
    }
    throw err;
  }
  res.json(ok<AccountMe>(await getAccount(user.id)));
});

// PUT /v1/account/guarantor
accountRouter.put("/guarantor", async (req, res) => {
  const input = body(req, guarantorSchema);
  const user = await loadEditableCustomer(authOf(req).userId);
  if (user.cnicNumber && input.cnicNumber === user.cnicNumber) {
    throw new HttpError(400, "guarantor_is_self", "Your guarantor must be someone other than you", {
      field: "cnicNumber",
    });
  }
  if (input.phone === user.phone) {
    throw new HttpError(400, "guarantor_is_self", "Your guarantor needs their own phone number", { field: "phone" });
  }
  await getPrisma().guarantor.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...input },
    update: { ...input, verified: false },
  });
  res.json(ok<AccountMe>(await getAccount(user.id)));
});

// POST /v1/account/documents/:type — multipart, one image in `file`
accountRouter.post("/documents/:type", async (req, res, next) => {
  const type = req.params.type as DocumentType;
  if (!(DOCUMENT_TYPES as readonly string[]).includes(type)) {
    throw new HttpError(404, "not_found", "Unknown document type");
  }
  const user = await loadEditableCustomer(authOf(req).userId);
  if (type === "student_id" && user.role !== "customer_student") {
    throw new HttpError(400, "not_a_student", "Only students upload a student ID");
  }

  // Run the upload middleware only after the cheap checks above pass.
  singleImageUpload(req, res, (err?: unknown) => {
    if (err) return next(err);
    void (async () => {
      const file = req.file!;
      const { key } = await getStorage().upload(file.buffer, { folder: `kyc/${user.id}`, mimeType: file.mimetype });
      const prisma = getPrisma();
      if (type === "student_id") {
        await prisma.student.update({ where: { userId: user.id }, data: { universityIdUrl: key } });
      } else {
        const column = { cnic_front: "cnicFrontUrl", cnic_back: "cnicBackUrl", selfie: "selfieUrl" }[type];
        await prisma.user.update({ where: { id: user.id }, data: { [column]: key } });
      }
      res.status(201).json(ok<AccountMe>(await getAccount(user.id)));
    })().catch(next);
  });
});

// POST /v1/account/verification/submit
accountRouter.post("/verification/submit", async (req, res) => {
  const user = await loadEditableCustomer(authOf(req).userId);
  const missing = buildChecklist(user).filter((i) => !i.done);
  if (missing.length) {
    throw new HttpError(400, "incomplete", "Finish every step before submitting", {
      missing: missing.map((i) => i.key),
    });
  }
  await getPrisma().user.update({
    where: { id: user.id },
    data: { verificationStatus: "pending", verificationSubmittedAt: new Date(), rejectionReason: null },
  });
  res.json(ok<AccountMe>(await getAccount(user.id)));
});
