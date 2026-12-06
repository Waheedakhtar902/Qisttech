import request from "supertest";
import { describe, expect, it } from "vitest";
import { useTestApp } from "../../test/setup.js";

const ctx = useTestApp();

const message = {
  name: "Ayesha Malik",
  email: "Ayesha@Example.com",
  phone: "0300 1234567",
  topic: "orders",
  message: "When will laptops with 16GB RAM be available?",
};

describe("contact form", () => {
  it("emails the message to support", async () => {
    const res = await request(ctx.app).post("/v1/contact").send(message);
    expect(res.status).toBe(201);
    const email = ctx.messenger.emails.at(-1)!;
    expect(email.subject).toBe("[Contact] Orders & delivery — Ayesha Malik");
    expect(email.text).toContain("From: Ayesha Malik <ayesha@example.com>");
    expect(email.text).toContain("Phone: +923001234567");
    expect(email.text).toContain("16GB RAM");
  });

  it("phone is optional", async () => {
    expect((await request(ctx.app).post("/v1/contact").send({ ...message, phone: "" })).status).toBe(201);
  });

  it("validates input", async () => {
    const res = await request(ctx.app).post("/v1/contact").send({ ...message, message: "hi", topic: "spam" });
    expect(res.status).toBe(400);
  });
});
