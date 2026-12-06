import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach } from "vitest";
import type { AuthSession, Role } from "@qisttech/shared";
import { createApp } from "../app.js";
import { PrismaClient } from "../generated/prisma/client.js";
import { MemoryStore, setKv } from "../lib/kv.js";
import { RecordingMessenger, setMessenger } from "../lib/messaging.js";
import { hashPassword } from "../lib/password.js";
import { setPrisma } from "../lib/prisma.js";
import { setPublicStorage, type PublicFileStorage } from "../lib/public-storage.js";
import { setStorage, type PrivateFileStorage } from "../lib/storage.js";

/** Stores files in memory; signed URLs are fake but recognisable. */
export class MemoryStorage implements PrivateFileStorage {
  files = new Map<string, Buffer>();
  async upload(data: Buffer, { folder }: { folder: string; mimeType: string }) {
    const key = `mem:${folder}/${this.files.size + 1}`;
    this.files.set(key, data);
    return { key };
  }
  async signedUrl(key: string) {
    return `https://files.test/${key}?signed=1`;
  }
}

/** Public files in memory; keys `mempub:<folder>/<n>`. */
export class MemoryPublicStorage implements PublicFileStorage {
  count = 0;
  async upload(_data: Buffer, { folder }: { folder: string; mimeType: string }) {
    const key = `mempub:${folder}/${++this.count}`;
    return { key, url: this.url(key) };
  }
  url(key: string) {
    return `https://img.test/${key.replace(/^mempub:/, "")}`;
  }
}

const MIGRATIONS_DIR = path.resolve(import.meta.dirname, "../../prisma/migrations");

/**
 * Starts an in-memory Postgres (PGlite) with every migration applied, served over
 * a local socket so the app uses the real Prisma pg adapter. Call once per test file.
 */
export function useTestApp() {
  const ctx = {
    app: createApp(),
    prisma: undefined as unknown as PrismaClient,
    kv: new MemoryStore(),
    messenger: new RecordingMessenger(),
    storage: new MemoryStorage(),
    publicStorage: new MemoryPublicStorage(),
  };

  let db: PGlite;
  let server: PGLiteSocketServer;

  beforeAll(async () => {
    db = new PGlite();
    for (const dir of (await readdir(MIGRATIONS_DIR, { withFileTypes: true })).filter((d) => d.isDirectory()).toSorted((a, b) => a.name.localeCompare(b.name))) {
      await db.exec(await readFile(path.join(MIGRATIONS_DIR, dir.name, "migration.sql"), "utf8"));
    }
    const port = 20000 + Math.floor(Math.random() * 20000);
    server = new PGLiteSocketServer({ db, port, host: "127.0.0.1" });
    await server.start();
    ctx.prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: `postgresql://postgres@127.0.0.1:${port}/postgres?sslmode=disable`, max: 1 }),
    });
    setPrisma(ctx.prisma);
    setKv(ctx.kv);
    setMessenger(ctx.messenger);
    setStorage(ctx.storage);
    setPublicStorage(ctx.publicStorage);
  });

  beforeEach(async () => {
    await ctx.prisma.$executeRawUnsafe(
      `TRUNCATE users, students, partners, guarantors, notifications, blacklist, products, product_edits,
                orders, installments, payments, tracking CASCADE`,
    );
    ctx.kv.clear();
    ctx.messenger.clear();
    ctx.storage.files.clear();
  });

  afterAll(async () => {
    await ctx.prisma?.$disconnect();
    await server?.stop();
    await db?.close();
  });

  return ctx;
}

export type TestCtx = ReturnType<typeof useTestApp>;

export const studentSignup = {
  fullName: "Ayesha Malik",
  email: "ayesha@example.com",
  phone: "0300 1234567",
  password: "a-strong-password",
  universityName: "University of the Punjab",
  universityEmail: "ayesha@pu.edu.pk",
  program: "BS Computer Science",
  semester: "5",
};

/** Signs up a student and returns the session plus the refresh cookie. */
export async function signUpStudent(ctx: TestCtx, overrides: Partial<typeof studentSignup> = {}) {
  const res = await request(ctx.app).post("/v1/auth/signup/student").send({ ...studentSignup, ...overrides });
  if (res.status !== 201) throw new Error(`signup failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { session: res.body.data as AuthSession, cookies: res.headers["set-cookie"] as unknown as string[] };
}

/** Reads the latest 6-digit code sent by SMS (phone) or email (university email). */
export function lastCode(ctx: TestCtx, channel: "phone" | "university_email"): string {
  const text = channel === "phone" ? ctx.messenger.sms.at(-1)?.body : ctx.messenger.emails.at(-1)?.text;
  const code = text?.match(/\b(\d{6})\b/)?.[1];
  if (!code) throw new Error(`no ${channel} code sent`);
  return code;
}

/** Creates a staff user directly in the database. */
let staffPhone = 0;

export async function createStaff(ctx: TestCtx, role: Extract<Role, "admin" | "partner">, email: string, password = "staff-password") {
  return ctx.prisma.user.create({
    data: {
      fullName: role === "admin" ? "Admin User" : "Partner User",
      email,
      phone: `+9231100${String(++staffPhone).padStart(5, "0")}`,
      passwordHash: await hashPassword(password),
      role,
      verificationStatus: "approved",
      ...(role === "partner" ? { partner: { create: { businessName: "Hafeez Centre Shop", contactPerson: "Bilal" } } } : {}),
    },
  });
}

export async function loginAs(
  ctx: TestCtx,
  email: string,
  password: string,
  app: "web" | "portal",
): Promise<request.Response> {
  return request(ctx.app).post("/v1/auth/login").send({ email, password, app });
}

/** A tiny valid PNG (1×1). */
export const PNG = Buffer.from(
  "89504e470d0a1a0a0000000d4948445200000001000000010806000000" +
    "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082",
  "hex",
);
