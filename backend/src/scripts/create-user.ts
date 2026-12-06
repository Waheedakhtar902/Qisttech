/**
 * Creates an admin or partner account (they can't sign up themselves).
 *
 *   pnpm --filter backend user:create -- --role admin --name "Waheed" --email admin@qisttech.com --phone 03001234567
 *   pnpm --filter backend user:create -- --role partner --name "Bilal" --email shop@example.com --phone 03211234567 \
 *        --business "Hafeez Centre Laptops" --contact "Bilal Ahmed" --address "Hafeez Centre, Lahore"
 *
 * The password is asked for interactively (input hidden), or read from CREATE_USER_PASSWORD.
 */
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { emailSchema, passwordSchema, phoneSchema } from "@qisttech/shared";
import { hashPassword } from "../lib/password.js";
import { getPrisma } from "../lib/prisma.js";

const { values } = parseArgs({
  options: {
    role: { type: "string" },
    name: { type: "string" },
    email: { type: "string" },
    phone: { type: "string" },
    business: { type: "string" },
    contact: { type: "string" },
    address: { type: "string" },
  },
});

function fail(message: string): never {
  console.error(`Error: ${message}`);
  process.exit(1);
}

async function askHidden(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  // Hide what is typed: print only the prompt.
  const rlInternal = rl as unknown as { _writeToOutput: (s: string) => void };
  // oxlint-disable-next-line no-underscore-dangle -- readline has no public option to mask input
  rlInternal._writeToOutput = (s: string) => {
    if (s.includes(question)) process.stdout.write(question);
  };
  const answer = await rl.question(question);
  rl.close();
  process.stdout.write("\n");
  return answer;
}

const role = values.role;
if (role !== "admin" && role !== "partner") fail("--role must be admin or partner");
if (!values.name) fail("--name is required");
const email = emailSchema.safeParse(values.email ?? "");
if (!email.success) fail("--email is missing or invalid");
const phone = phoneSchema.safeParse(values.phone ?? "");
if (!phone.success) fail("--phone is missing or not a Pakistani mobile number");
if (role === "partner" && !values.business) fail("--business is required for partners");

let password = process.env.CREATE_USER_PASSWORD;
if (!password) {
  password = await askHidden("Password (min 8 characters): ");
  const again = await askHidden("Repeat password: ");
  if (password !== again) fail("passwords do not match");
}
const pw = passwordSchema.safeParse(password);
if (!pw.success) fail(pw.error.issues[0]?.message ?? "invalid password");

const prisma = getPrisma();
const existing = await prisma.user.findFirst({ where: { OR: [{ email: email.data }, { phone: phone.data }] } });
if (existing) fail("a user with this email or phone already exists");

const user = await prisma.user.create({
  data: {
    fullName: values.name,
    email: email.data,
    phone: phone.data,
    phoneVerified: true,
    passwordHash: await hashPassword(pw.data),
    role,
    verificationStatus: "approved",
    verifiedAt: new Date(),
    ...(role === "partner"
      ? {
          partner: {
            create: {
              businessName: values.business!,
              contactPerson: values.contact ?? values.name,
              address: values.address ?? null,
            },
          },
        }
      : {}),
  },
});

console.info(`Created ${role} ${user.email} (${user.id}). Sign in at the portal.`);
await prisma.$disconnect();
