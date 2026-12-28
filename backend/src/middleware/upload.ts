import type { Request, RequestHandler, Response } from "express";
import { fileTypeFromBuffer } from "file-type";
import multer from "multer";
import { DOCUMENT_MIME_TYPES, MAX_DOCUMENT_BYTES } from "@qisttech/shared";
import { HttpError } from "../lib/http-error.js";

/**
 * Accepts one image in the `file` field, up to maxBytes. Checks the real file type from its
 * bytes (not the client's claimed type) and sets `req.file.mimetype` to the detected one.
 */
export function imageUpload(maxBytes: number): RequestHandler {
  const memory = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1, fields: 5 },
  });
  return (req, res, next) => handle(memory, maxBytes, req, res, next);
}

function handle(memory: multer.Multer, maxBytes: number, ...[req, res, next]: Parameters<RequestHandler>) {
  memory.single("file")(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      const message =
        err.code === "LIMIT_FILE_SIZE" ? `Images must be ${maxBytes / 1024 / 1024} MB or smaller` : err.message;
      return next(new HttpError(400, "invalid_upload", message));
    }
    if (err) return next(err);
    if (!req.file) return next(new HttpError(400, "invalid_upload", "Attach an image in the `file` field"));

    fileTypeFromBuffer(req.file.buffer)
      .then((type) => {
        if (!type || !(DOCUMENT_MIME_TYPES as readonly string[]).includes(type.mime)) {
          throw new HttpError(400, "invalid_upload", "Upload a JPG, PNG or WebP image");
        }
        req.file!.mimetype = type.mime;
        next();
      })
      .catch(next);
  });
}

/** Private images: identity documents (CNIC, selfie, student ID) and bank receipts. */
export const singleImageUpload: RequestHandler = imageUpload(MAX_DOCUMENT_BYTES);

/** Reads the image inside an async handler, once cheap checks have passed. Rejects with a 400 on a bad file. */
export async function receiveImage(req: Request, res: Response): Promise<Express.Multer.File> {
  await new Promise<void>((resolve, reject) => {
    singleImageUpload(req, res, (err?: unknown) => (err ? reject(err) : resolve()));
  });
  return req.file!;
}
