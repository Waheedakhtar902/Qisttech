import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";

/**
 * Public files (product photos). Unlike CNIC images (lib/storage.ts), anyone may view these,
 * so URLs are permanent and unsigned. The database stores the opaque key; URLs are derived.
 *
 * Keys:  `cldpub:<public_id>:<format>`  (Cloudinary)   ·   `localpub:<folder>/<uuid>.<ext>`  (development)
 */
export interface PublicFileStorage {
  upload(data: Buffer, options: { folder: string; mimeType: string }): Promise<{ key: string; url: string }>;
  url(key: string): string;
}

const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

class CloudinaryPublicStorage implements PublicFileStorage {
  constructor() {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }

  upload(data: Buffer, { folder }: { folder: string; mimeType: string }): Promise<{ key: string; url: string }> {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: `qisttech/public/${folder}`, type: "upload", resource_type: "image" },
        (error, result) => {
          if (error || !result) return reject(error ?? new Error("Cloudinary upload failed"));
          const key = `cldpub:${result.public_id}:${result.format}`;
          resolve({ key, url: this.url(key) });
        },
      );
      stream.end(data);
    });
  }

  url(key: string): string {
    const [, publicId = "", format = "jpg"] = /^cldpub:(.+):(\w+)$/.exec(key) ?? [];
    // f_auto/q_auto: Cloudinary serves a right-sized modern format (images aren't optimised by Next.js).
    return cloudinary.url(publicId, { secure: true, format, transformation: [{ fetch_format: "auto", quality: "auto" }] });
  }
}

export const LOCAL_PUBLIC_DIR = path.resolve(import.meta.dirname, "../../.uploads/public");

export class LocalPublicStorage implements PublicFileStorage {
  async upload(data: Buffer, { folder, mimeType }: { folder: string; mimeType: string }) {
    const name = `${folder}/${randomUUID()}.${EXTENSIONS[mimeType] ?? "bin"}`;
    await mkdir(path.join(LOCAL_PUBLIC_DIR, folder), { recursive: true });
    await writeFile(path.join(LOCAL_PUBLIC_DIR, name), data);
    const key = `localpub:${name}`;
    return { key, url: this.url(key) };
  }

  url(key: string): string {
    return `${env.API_PUBLIC_URL}/v1/files/public/${key.replace(/^localpub:/, "")}`;
  }
}

const SAFE_PUBLIC_PATH = /^[A-Za-z0-9_-]{1,64}\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

/** Reads a locally stored public file by its path under /v1/files/public/. Null if missing or unsafe. */
export async function readLocalPublicFile(relPath: string): Promise<{ data: Buffer; mimeType: string } | null> {
  if (!SAFE_PUBLIC_PATH.test(relPath)) return null;
  try {
    const data = await readFile(path.join(LOCAL_PUBLIC_DIR, relPath));
    const ext = relPath.split(".").pop()!;
    const mimeType = Object.entries(EXTENSIONS).find(([, e]) => e === ext)?.[0] ?? "application/octet-stream";
    return { data, mimeType };
  } catch {
    return null;
  }
}

let storage: PublicFileStorage | undefined;

export function getPublicStorage(): PublicFileStorage {
  if (!storage) {
    storage =
      env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET
        ? new CloudinaryPublicStorage()
        : new LocalPublicStorage();
  }
  return storage;
}

/** Test hook. */
export function setPublicStorage(next: PublicFileStorage) {
  storage = next;
}

export function isLocalPublicStorage(): boolean {
  return getPublicStorage() instanceof LocalPublicStorage;
}

/** Image keys a partner may use: only ones uploaded into their own folder. */
export function keyBelongsToFolder(key: string, folder: string): boolean {
  return key.startsWith(`localpub:${folder}/`) || key.startsWith(`cldpub:qisttech/public/${folder}/`) || key.startsWith(`mempub:${folder}/`);
}
