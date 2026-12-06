import type { AccountMe, ChecklistItem } from "@qisttech/shared";
import { HttpError } from "../../lib/http-error.js";
import { getPrisma } from "../../lib/prisma.js";

const accountInclude = { student: true, guarantor: true } as const;

async function loadUser(userId: string) {
  const user = await getPrisma().user.findUnique({ where: { id: userId }, include: accountInclude });
  if (!user) throw new HttpError(404, "not_found", "Account not found");
  return user;
}

type LoadedUser = Awaited<ReturnType<typeof loadUser>>;

export function isCustomerRole(role: string): boolean {
  return role === "customer_student" || role === "customer_general";
}

/** Details can change until the account is submitted (or again after a rejection). */
export function isEditable(user: Pick<LoadedUser, "verificationStatus" | "verificationSubmittedAt">): boolean {
  return user.verificationStatus !== "approved" && user.verificationSubmittedAt === null;
}

export function buildChecklist(user: LoadedUser): ChecklistItem[] {
  if (!isCustomerRole(user.role)) return [];
  const isStudent = user.role === "customer_student";
  const items: ChecklistItem[] = [
    { key: "phone", label: "Verify your phone number", done: user.phoneVerified },
  ];
  if (isStudent) {
    items.push({
      key: "university_email",
      label: "Verify your university email",
      done: user.student?.emailVerified ?? false,
    });
  }
  items.push(
    { key: "cnic_number", label: "Enter your CNIC number", done: !!user.cnicNumber },
    { key: "cnic_front", label: "Upload the front of your CNIC", done: !!user.cnicFrontUrl },
    { key: "cnic_back", label: "Upload the back of your CNIC", done: !!user.cnicBackUrl },
    { key: "selfie", label: "Take a selfie", done: !!user.selfieUrl },
  );
  if (isStudent) {
    items.push({ key: "student_id", label: "Upload your student ID card", done: !!user.student?.universityIdUrl });
  }
  items.push({ key: "guarantor", label: "Add a guarantor (parent or guardian)", done: !!user.guarantor });
  return items;
}

function toAccountMe(user: LoadedUser): AccountMe {
  const checklist = buildChecklist(user);
  const editable = isCustomerRole(user.role) && isEditable(user);
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    verificationStatus: user.verificationStatus,
    verificationSubmittedAt: user.verificationSubmittedAt?.toISOString() ?? null,
    rejectionReason: user.rejectionReason,
    cnicNumber: user.cnicNumber,
    student: user.student
      ? {
          universityName: user.student.universityName,
          universityEmail: user.student.universityEmail,
          program: user.student.program,
          semester: user.student.semester,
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
    checklist,
    canSubmit: editable && checklist.length > 0 && checklist.every((i) => i.done),
    editable,
  };
}

export async function getAccount(userId: string): Promise<AccountMe> {
  return toAccountMe(await loadUser(userId));
}

/** Loads the user and throws unless their details can still be changed. */
export async function loadEditableCustomer(userId: string): Promise<LoadedUser> {
  const user = await loadUser(userId);
  if (!isEditable(user)) {
    throw new HttpError(
      409,
      "not_editable",
      user.verificationStatus === "approved"
        ? "Your account is already verified"
        : "Your details are being reviewed and can't be changed right now",
    );
  }
  return user;
}

export { loadUser };
