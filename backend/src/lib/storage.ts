import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";

/** Signed links to private files expire after this long. */
export const SIGNED_URL_TTL_SECONDS = 15 * 60;

export interface StoredFile {
  /** Opaque key saved in the database, e.g. `cld:qisttech/private/...:jpg` or `local:abc.jpg`. */
  key: string;
}

export interface PrivateFileStorage {
  /** Stores a private file. `folder` groups files, e.g. `kyc/<userId>`. */
  upload(data: Buffer, options: { folder: string; mimeType: string }): Promise<StoredFile>;
  /** Returns a short-lived URL an admin's browser can open. */
  signedUrl(key: string): Promise<string>;
}

const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

// ─── Cloudinary (production) ────────────────────────────────────────────────

class CloudinaryStorage implements PrivateFileStorage {
  constructor() {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }

  upload(data: Buffer, { folder }: { folder: string; mimeType: string }): Promise<StoredFile> {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        // "authenticated" assets can only be fetched through signed URLs.
        { folder: `qisttech/private/${folder}`, type: "authenticated", resource_type: "image" },
        (error, result) => {
          if (error || !result) return reject(error ?? new Error("Cloudinary upload failed"));
          resolve({ key: `cld:${result.public_id}:${result.format}` });
        },
      );
      stream.end(data);
    });
  }

  async signedUrl(key: string): Promise<string> {
    const [, publicId = "", format = "jpg"] = /^cld:(.+):(\w+)$/.exec(key) ?? [];
    // private_download_url links expire; plain signed delivery URLs would not.
    return cloudinary.utils.private_download_url(publicId, format, {
      type: "authenticated",
      resource_type: "image",
      attachment: false,
      expires_at: Math.floor(Date.now() / 1000) + SIGNED_URL_TTL_SECONDS,
    });
  }
}

// ─── Local disk (development only) ─────────────────────────────────────────

export const LOCAL_UPLOAD_DIR = path.resolve(import.meta.dirname, "../../.uploads");

function localSignature(name: string, expires: number) {
  return createHmac("sha256", `${env.JWT_SECRET ?? "test"}:files`).update(`${name}:${expires}`).digest("hex");
}

export class LocalStorage implements PrivateFileStorage {
  async upload(data: Buffer, { mimeType }: { folder: string; mimeType: string }): Promise<StoredFile> {
    await mkdir(LOCAL_UPLOAD_DIR, { recursive: true });
    const name = `${randomUUID()}.${EXTENSIONS[mimeType] ?? "bin"}`;
    await writeFile(path.join(LOCAL_UPLOAD_DIR, name), data);
    return { key: `local:${name}` };
  }

  async signedUrl(key: string): Promise<string> {
    const name = key.replace(/^local:/, "");
    const expires = Math.floor(Date.now() / 1000) + SIGNED_URL_TTL_SECONDS;
    return `${env.API_PUBLIC_URL}/v1/files/${encodeURIComponent(name)}?expires=${expires}&sig=${localSignature(name, expires)}`;
  }
}

/** Validates a local signed link and returns the file contents, or null if invalid/expired. */
export async function readLocalSignedFile(
  name: string,
  expires: string | undefined,
  sig: string | undefined,
): Promise<{ data: Buffer; mimeType: string } | null> {
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(name) || !expires || !sig) return null;
  const exp = Number(expires);
  if (!Number.isInteger(exp) || exp < Date.now() / 1000) return null;
  const expected = Buffer.from(localSignature(name, exp), "hex");
  const actual = Buffer.from(sig, "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const data = await readFile(path.join(LOCAL_UPLOAD_DIR, name));
    const ext = name.split(".").pop()!;
    const mimeType = Object.entries(EXTENSIONS).find(([, e]) => e === ext)?.[0] ?? "application/octet-stream";
    return { data, mimeType };
  } catch {
    return null;
  }
}

let storage: PrivateFileStorage | undefined;

export function getStorage(): PrivateFileStorage {
  if (!storage) {
    if (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
      storage = new CloudinaryStorage();
    } else {
      if (env.NODE_ENV === "development") {
        console.warn(`Cloudinary not configured: storing private uploads in ${LOCAL_UPLOAD_DIR}`);
      }
      storage = new LocalStorage();
    }
  }
  return storage;
}

/** Test hook. */
export function setStorage(next: PrivateFileStorage) {
  storage = next;
}

/** Local files are served only when local storage is in use (never in production). */
export function isLocalStorage(): boolean {
  return getStorage() instanceof LocalStorage;
}
