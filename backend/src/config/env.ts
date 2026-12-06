import { z } from "zod";

const booleanFlag = z
  .enum(["true", "false"])
  .default("false")
  .transform((v) => v === "true");

// Third-party keys are optional in development (local stand-ins are used instead —
// see lib/kv.ts, lib/storage.ts, lib/messaging.ts), but all are required in production.
const REQUIRED_IN_PRODUCTION = [
  "DATABASE_URL",
  "REDIS_URL",
  "JWT_SECRET",
  "JWT_REFRESH_SECRET",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
  "RESEND_API_KEY",
  "TWILIO_ACCOUNT_SID",
  "TWILIO_AUTH_TOKEN",
  "TWILIO_PHONE_NUMBER",
  "EMAIL_FROM",
  "SUPPORT_EMAIL",
] as const;

// Needed to run the API at all (login). Tests supply their own values.
const REQUIRED_OUTSIDE_TEST = ["JWT_SECRET", "JWT_REFRESH_SECRET"] as const;

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    CORS_ORIGINS: z
      .string()
      .default("http://localhost:3000,http://localhost:3001")
      .transform((s) => s.split(",").map((o) => o.trim()).filter(Boolean)),
    GENERAL_SIGNUP_ENABLED: booleanFlag,
    // Public base URL of this API. Used for signed links to locally stored files in development.
    API_PUBLIC_URL: z.url().default("http://localhost:4000"),

    // Pooled connection (app runtime). Written to the root .env.local by `neon env pull`.
    DATABASE_URL: z.string().optional(),
    // Direct connection (Prisma migrations only — read in prisma.config.ts).
    DATABASE_URL_UNPOOLED: z.string().optional(),
    REDIS_URL: z.string().optional(),
    JWT_SECRET: z.string().min(32).optional(),
    JWT_REFRESH_SECRET: z.string().min(32).optional(),
    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY: z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),
    RESEND_API_KEY: z.string().optional(),
    TWILIO_ACCOUNT_SID: z.string().optional(),
    TWILIO_AUTH_TOKEN: z.string().optional(),
    TWILIO_PHONE_NUMBER: z.string().optional(),
    // Sender for Resend emails, e.g. "QistTech <no-reply@qisttech.com>" (domain must be verified in Resend).
    EMAIL_FROM: z.string().optional(),
    // Inbox for the website's contact form (POST /v1/contact).
    SUPPORT_EMAIL: z.email().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "test") {
      for (const key of REQUIRED_OUTSIDE_TEST) {
        if (!env[key]) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `${key} is required (see backend/.env.example for how to generate one)`,
          });
        }
      }
    }
    if (env.NODE_ENV !== "production") return;
    for (const key of REQUIRED_IN_PRODUCTION) {
      if (!env[key]) {
        ctx.addIssue({ code: "custom", path: [key], message: `${key} is required in production` });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // Treat empty strings (e.g. `JWT_SECRET=` in .env) as unset.
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ""));
  const result = envSchema.safeParse(cleaned);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  return result.data;
}

export const env = loadEnv();
