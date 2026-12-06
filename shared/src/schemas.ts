import { z } from "zod";

// Request-body schemas shared by the backend (validation) and the frontends (forms).
// Transforms normalise input, so the backend always stores one canonical format.

/** Pakistani mobile number → E.164 `+923XXXXXXXXX`. Accepts 03XX…, 923XX…, +923XX…, with spaces/dashes. */
export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(
    z
      .string()
      .regex(/^(?:\+92|92|0)3\d{9}$/, "Enter a Pakistani mobile number, e.g. 0300 1234567")
      .transform((v) => `+92${v.replace(/^(?:\+92|92|0)/, "")}`),
  );

/** CNIC → `XXXXX-XXXXXXX-X`. Accepts with or without dashes. */
export const cnicSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/-/g, ""))
  .pipe(
    z
      .string()
      .regex(/^\d{13}$/, "CNIC must be 13 digits, e.g. 35202-1234567-1")
      .transform((v) => `${v.slice(0, 5)}-${v.slice(5, 12)}-${v.slice(12)}`),
  );

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));

/** University emails must be on a Pakistani academic domain. Admins still review manually. */
export const UNIVERSITY_EMAIL_SUFFIXES = [".edu.pk"] as const;

export const universityEmailSchema = emailSchema.refine(
  (v) => UNIVERSITY_EMAIL_SUFFIXES.some((s) => v.endsWith(s)),
  "Use your university email (ending in .edu.pk)",
);

// bcrypt only uses the first 72 bytes of a password.
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters");

const nameSchema = z.string().trim().min(2, "Enter your full name").max(255);

export const generalSignupSchema = z.object({
  fullName: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
});
export type GeneralSignupInput = z.input<typeof generalSignupSchema>;

export const studentSignupSchema = generalSignupSchema.extend({
  universityName: z.string().trim().min(2, "Enter your university").max(255),
  universityEmail: universityEmailSchema,
  program: z.string().trim().max(255).optional(),
  semester: z.string().trim().max(50).optional(),
});
export type StudentSignupInput = z.input<typeof studentSignupSchema>;

/** Which frontend the session belongs to. Each gets its own refresh cookie. */
export const CLIENT_APPS = ["web", "portal"] as const;
export type ClientApp = (typeof CLIENT_APPS)[number];

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(72),
  app: z.enum(CLIENT_APPS),
});
export type LoginInput = z.input<typeof loginSchema>;

export const refreshSchema = z.object({ app: z.enum(CLIENT_APPS) });

export const OTP_CHANNELS = ["phone", "university_email"] as const;
export type OtpChannel = (typeof OTP_CHANNELS)[number];

export const verifyOtpSchema = z.object({
  channel: z.enum(OTP_CHANNELS),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
});
export type VerifyOtpInput = z.input<typeof verifyOtpSchema>;

export const resendOtpSchema = z.object({ channel: z.enum(OTP_CHANNELS) });

export const identitySchema = z.object({ cnicNumber: cnicSchema });
export type IdentityInput = z.input<typeof identitySchema>;

export const GUARANTOR_RELATIONSHIPS = ["parent", "guardian", "sibling", "spouse", "other"] as const;

export const guarantorSchema = z.object({
  fullName: nameSchema,
  cnicNumber: cnicSchema,
  phone: phoneSchema,
  relationship: z.enum(GUARANTOR_RELATIONSHIPS),
});
export type GuarantorInput = z.input<typeof guarantorSchema>;

export const DOCUMENT_TYPES = ["cnic_front", "cnic_back", "selfie", "student_id"] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const DOCUMENT_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const rejectVerificationSchema = z.object({
  reason: z.string().trim().min(5, "Give the customer a reason (at least 5 characters)").max(1000),
});
export type RejectVerificationInput = z.input<typeof rejectVerificationSchema>;

export const CONTACT_TOPICS = ["general", "verification", "orders", "payments", "partners", "other"] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export const CONTACT_TOPIC_LABELS: Record<ContactTopic, string> = {
  general: "General question",
  verification: "Account verification",
  orders: "Orders & delivery",
  payments: "Payments",
  partners: "Become a partner shop",
  other: "Something else",
};

/** Body of POST /v1/contact. */
export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(120),
  email: emailSchema,
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || undefined)
    .pipe(phoneSchema.optional()),
  topic: z.enum(CONTACT_TOPICS),
  message: z.string().trim().min(10, "Tell us a bit more (at least 10 characters)").max(3000),
});
export type ContactInput = z.input<typeof contactSchema>;
