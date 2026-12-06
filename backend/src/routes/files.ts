import { Router, type Router as ExpressRouter } from "express";
import { HttpError } from "../lib/http-error.js";
import { isLocalPublicStorage, readLocalPublicFile } from "../lib/public-storage.js";
import { isLocalStorage, readLocalSignedFile } from "../lib/storage.js";

/**
 * GET /v1/files/:name?expires=&sig= — serves privately stored files from local disk
 * via signed links. Only active when Cloudinary isn't configured (development).
 */
export const filesRouter: ExpressRouter = Router();

// GET /v1/files/public/:folder/:name — locally stored public files (product photos), development only.
filesRouter.get("/public/:folder/:name", async (req, res) => {
  if (!isLocalPublicStorage()) throw new HttpError(404, "not_found", "Not found");
  const file = await readLocalPublicFile(`${req.params.folder}/${req.params.name}`);
  if (!file) throw new HttpError(404, "not_found", "Not found");
  res.setHeader("Content-Type", file.mimeType);
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable"); // names are random UUIDs, never reused
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  res.send(file.data);
});

filesRouter.get("/:name", async (req, res) => {
  if (!isLocalStorage()) throw new HttpError(404, "not_found", "Not found");
  const { expires, sig } = req.query;
  const file = await readLocalSignedFile(
    req.params.name,
    typeof expires === "string" ? expires : undefined,
    typeof sig === "string" ? sig : undefined,
  );
  if (!file) throw new HttpError(404, "not_found", "This link is invalid or has expired");
  res.setHeader("Content-Type", file.mimeType);
  res.setHeader("Cache-Control", "private, no-store");
  // Helmet's default CORP header blocks <img> on another origin (the portal); allow it here.
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  res.send(file.data);
});
