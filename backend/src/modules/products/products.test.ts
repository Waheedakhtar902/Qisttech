import request from "supertest";
import { describe, expect, it } from "vitest";
import { PNG, createStaff, loginAs, signUpStudent, useTestApp, type TestCtx } from "../../test/setup.js";

const ctx = useTestApp();

type Headers = { Authorization: string };

async function staff(c: TestCtx, role: "admin" | "partner", email: string): Promise<Headers> {
  await createStaff(c, role, email);
  const res = await loginAs(c, email, "staff-password", "portal");
  return { Authorization: `Bearer ${res.body.data.accessToken}` };
}

async function uploadImages(c: TestCtx, auth: Headers, n = 4): Promise<string[]> {
  const keys: string[] = [];
  for (let i = 0; i < n; i++) {
    const res = await request(c.app).post("/v1/partner/uploads/product-image").set(auth).attach("file", PNG, "p.png");
    expect(res.status).toBe(201);
    keys.push(res.body.data.key);
  }
  return keys;
}

const laptop = {
  name: "Dell Latitude 5420",
  category: "laptop",
  brand: "Dell",
  model: "Latitude 5420",
  condition: "grade_a",
  price: 80000,
  description: "11th Gen i5, great battery.",
  specs: { Processor: "Intel Core i5 11th Gen", RAM: "8GB" },
  colorOptions: ["Black"],
  storageOptions: ["256GB SSD"],
  ramOptions: ["8GB"],
};

async function createProduct(c: TestCtx, auth: Headers, overrides: Record<string, unknown> = {}) {
  const images = await uploadImages(c, auth);
  const res = await request(c.app).post("/v1/partner/products").set(auth).send({ ...laptop, images, ...overrides });
  expect(res.status).toBe(201);
  return res.body.data as { id: string; images: { key: string }[] } & typeof laptop;
}

async function setup(c: TestCtx) {
  const partner = await staff(c, "partner", "shop@test.pk");
  const admin = await staff(c, "admin", "admin@test.pk");
  return { partner, admin };
}

const catalog = (c: TestCtx, query = "") => request(c.app).get(`/v1/catalog/products${query}`);

describe("partner products", () => {
  it("requires at least 4 photos", async () => {
    const { partner } = await setup(ctx);
    const images = await uploadImages(ctx, partner, 3);
    const res = await request(ctx.app).post("/v1/partner/products").set(partner).send({ ...laptop, images });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body.error.details)).toContain("at least 4 photos");
  });

  it("rejects photos that weren't uploaded by this partner", async () => {
    const { partner } = await setup(ctx);
    const images = ["mempub:someone-else/1", "mempub:someone-else/2", "mempub:someone-else/3", "mempub:someone-else/4"];
    const res = await request(ctx.app).post("/v1/partner/products").set(partner).send({ ...laptop, images });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("invalid_images");
  });

  it("new products wait for approval and are not in the catalog", async () => {
    const { partner } = await setup(ctx);
    const product = await createProduct(ctx, partner);
    expect(product).toMatchObject({ approvalStatus: "pending", availability: "in_stock", price: 80000 });
    expect((await catalog(ctx)).body.data.items).toHaveLength(0);
    expect((await request(ctx.app).get(`/v1/catalog/products/${product.id}`)).status).toBe(404);
  });

  it("partners only ever see their own products", async () => {
    const { partner } = await setup(ctx);
    const other = await staff(ctx, "partner", "other@test.pk");
    const product = await createProduct(ctx, partner);
    expect((await request(ctx.app).get("/v1/partner/products").set(other)).body.data).toHaveLength(0);
    expect((await request(ctx.app).get(`/v1/partner/products/${product.id}`).set(other)).status).toBe(404);
    expect((await request(ctx.app).put(`/v1/partner/products/${product.id}`).set(other).send(laptop)).status).toBe(400);
    expect((await request(ctx.app).delete(`/v1/partner/products/${product.id}`).set(other)).status).toBe(404);
  });

  it("customers and admins can't use partner routes", async () => {
    const { admin } = await setup(ctx);
    const { session } = await signUpStudent(ctx);
    expect((await request(ctx.app).get("/v1/partner/products").set({ Authorization: `Bearer ${session.accessToken}` })).status).toBe(403);
    expect((await request(ctx.app).get("/v1/partner/products").set(admin)).status).toBe(403);
  });
});

describe("approval and catalog visibility", () => {
  it("approval puts the product in the catalog and notifies the partner", async () => {
    const { partner, admin } = await setup(ctx);
    const product = await createProduct(ctx, partner);

    const queue = await request(ctx.app).get("/v1/admin/products?status=pending").set(admin);
    expect(queue.body.data.map((p: { id: string }) => p.id)).toEqual([product.id]);
    expect(queue.body.data[0].partnerName).toBe("Hafeez Centre Shop");

    expect((await request(ctx.app).put(`/v1/admin/products/${product.id}/approve`).set(admin)).status).toBe(200);
    const list = await catalog(ctx);
    expect(list.body.data.items).toHaveLength(1);
    expect(list.body.data.items[0]).toMatchObject({ id: product.id, price: 80000 });
    expect(list.body.data.items[0].image).toMatch(/^https:\/\/img\.test\//);

    const detail = await request(ctx.app).get(`/v1/catalog/products/${product.id}`);
    expect(detail.body.data.images).toHaveLength(4);
    expect(detail.body.data.specs).toEqual(laptop.specs);
    expect(ctx.messenger.emails.at(-1)?.subject).toBe("Approved: Dell Latitude 5420");
  });

  it("a price change stays live and shows at once (cache invalidated)", async () => {
    const { partner, admin } = await setup(ctx);
    const product = await createProduct(ctx, partner);
    await request(ctx.app).put(`/v1/admin/products/${product.id}/approve`).set(admin);
    expect((await catalog(ctx)).body.data.items[0].price).toBe(80000); // now cached

    const images = product.images.map((i) => i.key);
    const res = await request(ctx.app).put(`/v1/partner/products/${product.id}`).set(partner).send({ ...laptop, images, price: 78000 });
    expect(res.body.data.approvalStatus).toBe("approved");
    expect((await catalog(ctx)).body.data.items[0].price).toBe(78000);
  });

  it("a content change sends an approved product back for review", async () => {
    const { partner, admin } = await setup(ctx);
    const product = await createProduct(ctx, partner);
    await request(ctx.app).put(`/v1/admin/products/${product.id}/approve`).set(admin);
    const images = product.images.map((i) => i.key);
    const res = await request(ctx.app)
      .put(`/v1/partner/products/${product.id}`)
      .set(partner)
      .send({ ...laptop, images, condition: "new" });
    expect(res.body.data.approvalStatus).toBe("pending");
    expect((await catalog(ctx)).body.data.items).toHaveLength(0);
  });

  it("spec key order alone is not a change", async () => {
    const { partner, admin } = await setup(ctx);
    const product = await createProduct(ctx, partner);
    await request(ctx.app).put(`/v1/admin/products/${product.id}/approve`).set(admin);
    const images = product.images.map((i) => i.key);
    const res = await request(ctx.app)
      .put(`/v1/partner/products/${product.id}`)
      .set(partner)
      .send({ ...laptop, images, specs: { RAM: "8GB", Processor: "Intel Core i5 11th Gen" } });
    expect(res.body.data.approvalStatus).toBe("approved");
  });

  it("out of stock, deleted, and suspended-partner products are hidden", async () => {
    const { partner, admin } = await setup(ctx);
    const a = await createProduct(ctx, partner, { name: "Product A" });
    const b = await createProduct(ctx, partner, { name: "Product B" });
    for (const p of [a, b]) await request(ctx.app).put(`/v1/admin/products/${p.id}/approve`).set(admin);
    expect((await catalog(ctx)).body.data.total).toBe(2);

    await request(ctx.app).patch(`/v1/partner/products/${a.id}/availability`).set(partner).send({ availability: "out_of_stock" });
    expect((await catalog(ctx)).body.data.total).toBe(1);
    await request(ctx.app).delete(`/v1/partner/products/${b.id}`).set(partner);
    expect((await catalog(ctx)).body.data.total).toBe(0);

    await request(ctx.app).patch(`/v1/partner/products/${a.id}/availability`).set(partner).send({ availability: "in_stock" });
    expect((await catalog(ctx)).body.data.total).toBe(1);
    await ctx.prisma.partner.updateMany({ data: { status: "suspended" } });
    await ctx.kv.incr("catalog:version", 60); // status changes outside the API don't bump the cache
    expect((await catalog(ctx)).body.data.total).toBe(0);
  });

  it("rejection tells the partner why; editing resubmits", async () => {
    const { partner, admin } = await setup(ctx);
    const product = await createProduct(ctx, partner);
    expect((await request(ctx.app).put(`/v1/admin/products/${product.id}/reject`).set(admin).send({})).status).toBe(400);
    await request(ctx.app).put(`/v1/admin/products/${product.id}/reject`).set(admin).send({ reason: "Photos are too dark." });

    const mine = await request(ctx.app).get(`/v1/partner/products/${product.id}`).set(partner);
    expect(mine.body.data).toMatchObject({ approvalStatus: "rejected", rejectionReason: "Photos are too dark." });

    const images = await uploadImages(ctx, partner);
    const res = await request(ctx.app).put(`/v1/partner/products/${product.id}`).set(partner).send({ ...laptop, images });
    expect(res.body.data).toMatchObject({ approvalStatus: "pending", rejectionReason: null });
  });
});

describe("admin edits", () => {
  it("are logged with before/after and the partner is told", async () => {
    const { partner, admin } = await setup(ctx);
    const product = await createProduct(ctx, partner);
    await request(ctx.app).put(`/v1/admin/products/${product.id}/approve`).set(admin);

    expect((await request(ctx.app).put(`/v1/admin/products/${product.id}`).set(admin).send({ price: 75000 })).status).toBe(400); // no reason
    const res = await request(ctx.app)
      .put(`/v1/admin/products/${product.id}`)
      .set(admin)
      .send({ price: 75000, reason: "Market price dropped" });
    expect(res.status).toBe(200);
    expect(res.body.data.approvalStatus).toBe("approved");
    expect(res.body.data.edits[0]).toMatchObject({
      editedBy: "Admin User",
      reason: "Market price dropped",
      changes: { price: { from: 80000, to: 75000 } },
    });
    expect(ctx.messenger.emails.at(-1)?.text).toContain("price Rs. 80,000 → Rs. 75,000");
    expect((await catalog(ctx)).body.data.items[0].price).toBe(75000);

    const same = await request(ctx.app).put(`/v1/admin/products/${product.id}`).set(admin).send({ price: 75000, reason: "again" });
    expect(same.body.error.code).toBe("no_changes");
  });
});

describe("catalog", () => {
  it("filters, searches and sorts", async () => {
    const { partner, admin } = await setup(ctx);
    const items = [
      { name: "Dell Latitude", category: "laptop", condition: "grade_a", price: 80000, brand: "Dell" },
      { name: "HP EliteBook", category: "laptop", condition: "grade_b", price: 65000, brand: "HP" },
      { name: "iPhone 12", category: "phone", condition: "grade_a", price: 95000, brand: "Apple" },
    ];
    for (const item of items) {
      const p = await createProduct(ctx, partner, item);
      await request(ctx.app).put(`/v1/admin/products/${p.id}/approve`).set(admin);
    }
    const names = async (q: string) => (await catalog(ctx, q)).body.data.items.map((p: { name: string }) => p.name);
    expect(await names("?category=laptop&sort=price_asc")).toEqual(["HP EliteBook", "Dell Latitude"]);
    expect(await names("?condition=grade_a&sort=price_desc")).toEqual(["iPhone 12", "Dell Latitude"]);
    expect(await names("?minPrice=70000&maxPrice=90000")).toEqual(["Dell Latitude"]);
    expect(await names("?q=apple")).toEqual(["iPhone 12"]);
    expect((await catalog(ctx, "?category=car")).status).toBe(400);
  });

  it("monthly plans need a customer session and use the customer's own markup", async () => {
    const { partner, admin } = await setup(ctx);
    const p = await createProduct(ctx, partner);
    await request(ctx.app).put(`/v1/admin/products/${p.id}/approve`).set(admin);

    expect((await request(ctx.app).get(`/v1/catalog/products/${p.id}/plans`)).status).toBe(401);
    expect((await request(ctx.app).get(`/v1/catalog/products/${p.id}/plans`).set(admin)).status).toBe(403);

    const { session } = await signUpStudent(ctx);
    const student = await request(ctx.app)
      .get(`/v1/catalog/products/${p.id}/plans`)
      .set({ Authorization: `Bearer ${session.accessToken}` });
    expect(student.body.data).toMatchObject({ customerType: "student", markupPercentage: 7, markupAmount: 5600, serviceFee: 1500 });
    expect(student.body.data.plans).toEqual([
      { plan: 3, monthlyAmount: 29033, lastAmount: 29034, totalAmount: 87100 },
      { plan: 6, monthlyAmount: 14516, lastAmount: 14520, totalAmount: 87100 },
    ]);

    await ctx.prisma.user.create({
      data: { fullName: "Gen", email: "gen@x.pk", phone: "+923339998887", passwordHash: "x", role: "customer_general" },
    });
    const general = await ctx.prisma.user.findUniqueOrThrow({ where: { email: "gen@x.pk" } });
    const { signAccessToken } = await import("../../lib/tokens.js");
    const token = signAccessToken({ userId: general.id, role: "customer_general", verified: false });
    const res = await request(ctx.app).get(`/v1/catalog/products/${p.id}/plans`).set({ Authorization: `Bearer ${token}` });
    expect(res.body.data).toMatchObject({ customerType: "general", markupPercentage: 10, markupAmount: 8000 });
  });
});
