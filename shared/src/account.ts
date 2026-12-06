import type { Role, VerificationStatus } from "./enums.js";
import type { DocumentType } from "./schemas.js";

/** A step the customer must finish before submitting for verification. */
export interface ChecklistItem {
  key: "phone" | "university_email" | "cnic_number" | DocumentType | "guarantor";
  label: string;
  done: boolean;
}

/** Response of GET /v1/account/me. */
export interface AccountMe {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  verificationStatus: VerificationStatus;
  verificationSubmittedAt: string | null;
  rejectionReason: string | null;
  cnicNumber: string | null;
  student: {
    universityName: string;
    universityEmail: string;
    program: string | null;
    semester: string | null;
  } | null;
  guarantor: {
    fullName: string;
    cnicNumber: string;
    phone: string;
    relationship: string;
  } | null;
  /** Only for customers. Empty for admins and partners. */
  checklist: ChecklistItem[];
  /** True when every checklist item is done and the account can be submitted. */
  canSubmit: boolean;
  /** True while details can still be changed (not submitted, or rejected). */
  editable: boolean;
}

/** Response of the auth endpoints that start a session. */
export interface AuthSession {
  accessToken: string;
  user: { id: string; fullName: string; email: string; role: Role; verified: boolean };
}

/** Row of GET /v1/admin/verification/queue. */
export interface VerificationQueueItem {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  universityName: string | null;
  submittedAt: string;
}

/** Response of GET /v1/admin/verification/:userId. */
export interface VerificationDetail extends VerificationQueueItem {
  cnicNumber: string | null;
  verificationStatus: VerificationStatus;
  phoneVerified: boolean;
  student: AccountMe["student"] & { emailVerified: boolean } | null;
  guarantor: AccountMe["guarantor"];
  /** Short-lived signed URLs. Never cache or share these. */
  documents: Partial<Record<DocumentType, string>>;
}
