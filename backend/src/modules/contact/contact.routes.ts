import { Router, type Router as ExpressRouter } from "express";
import { rateLimit } from "express-rate-limit";
import { CONTACT_TOPIC_LABELS, contactSchema, type ApiSuccess } from "@qisttech/shared";
import { env } from "../../config/env.js";
import { HttpError } from "../../lib/http-error.js";
import { getMessenger } from "../../lib/messaging.js";
import { body } from "../../middleware/validate.js";

/** POST /v1/contact — the website's contact form. Emails the message to SUPPORT_EMAIL. */
export const contactRouter: ExpressRouter = Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { ok: false, error: { code: "rate_limited", message: "Too many messages. Please try again in 15 minutes." } },
});

contactRouter.post("/", limiter, async (req, res) => {
  const input = body(req, contactSchema);
  const to = env.SUPPORT_EMAIL;
  if (!to && env.NODE_ENV === "production") {
    throw new HttpError(503, "unavailable", "The contact form isn't available right now. Please email or WhatsApp us.");
  }
  try {
    await getMessenger().sendEmail({
      to: to ?? "support@localhost",
      subject: `[Contact] ${CONTACT_TOPIC_LABELS[input.topic]} — ${input.name}`,
      text: [
        `From: ${input.name} <${input.email}>`,
        input.phone ? `Phone: ${input.phone}` : null,
        `Topic: ${CONTACT_TOPIC_LABELS[input.topic]}`,
        "",
        input.message,
      ]
        .filter((l) => l !== null)
        .join("\n"),
    });
  } catch (err) {
    console.error("Contact form email failed:", err);
    throw new HttpError(502, "send_failed", "We couldn't send your message. Please try again or email us.");
  }
  const ok: ApiSuccess<{ sent: true }> = { ok: true, data: { sent: true } };
  res.status(201).json(ok);
});
