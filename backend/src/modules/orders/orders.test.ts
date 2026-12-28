import request from "supertest";
import { describe, expect, it } from "vitest";
import { PNG, createStaff, loginAs, signUpStudent, useTestApp, type TestCtx } from "../../test/setup.js";
import { pakistanDate } from "../../lib/pakistan-time.js";
import { signAccessToken } from "../../lib/tokens.js";
import { expirePendingOrders } from "./order.service.js";

const ctx = useTestApp();

type Headers = { Authorization: string };
const bearer = (t: string): Headers => ({ Authorization: `Bearer ${t}` });

async function staff(c: TestCtx, role: "admin" | "partner", email: string) {
  await createStaff(c, role, email);
  return bearer((await loginAs(c, email, "staff-password", "portal")).body.data.accessToken);
}

/** A live product (approved, in stock) from a fresh partner, plus an admin. */
async function liveProduct(c: TestCtx, overrides: Record<string, unknown> = {}) {
  const partner = await staff(c, "partner", "shop@test.pk");
  const admin = await staff(c, "admin", "admin@test.pk");
  const images: string[] = [];
  for (let i = 0; i < 4; i++) {
    images.push((await request(c.app).post("/v1/partner/uploads/product-image").set(partner).attach("file", PNG, "p.png")).body.data.key);
  }
  const product = (
    await request(c.app)
      .post("/v1/partner/products")
      .set(partner)
      .send({
        name: "Dell Latitude 5420",
        category: "laptop",
        condition: "grade_a",
        price: 80000,
        images,
        storageOptions: ["256GB SSD", "512GB SSD"],
        colorOptions: ["Black"],
        ...overrides,
      })
  ).body.data;
  await request(c.app).put(`/v1/admin/products/${product.id}/approve`).set(admin);
  return { product, partner, admin };
}

/** A verified student session. */
async function verifiedStudent(c: TestCtx, overrides: Record<string, string> = {}) {
  const { session } = await signUpStudent(c, overrides);
  await c.prisma.user.update({ where: { id: session.user.id }, data: { verificationStatus: "approved" } });
  return { auth: bearer(signAccessToken({ userId: session.user.id, role: "customer_student", verified: true })), userId: session.user.id };
}

const checkout = (productId: string, extra: Record<string, unknown> = {}) => ({
  productId,
  plan: 6,
  selectedStorage: "512GB SSD",
  address: "House 12, Street 4",
  area: "Johar Town",
  ...extra,
});

describe("checkout", () => {
  it("creates a pending order with the price locked and a 6-month schedule", async () => {
    const { product } = await liveProduct(ctx);
    const { auth } = await verifiedStudent(ctx);
    const res = await request(ctx.app).post("/v1/customer/orders").set(auth).send(checkout(product.id));
    expect(res.status).toBe(201);
    const order = res.body.data;
    expect(order).toMatchObject({
      status: "pending",
      productPriceAtOrder: 80000,
      markupPercentage: 7,
      markupAmount: 5600,
      serviceFee: 1500,
      totalAmount: 87100,
      monthlyAmount: 14516,
      installmentPlan: 6,
      selectedStorage: "512GB SSD",
      selectedColor: "Black", // only one option → chosen automatically
      deliveryAddress: "House 12, Street 4, Johar Town, Lahore",
    });
    expect(order.reference).toMatch(/^QT-[0-9A-F]{6}$/);
    expect(order.installments.map((i: { amount: number }) => i.amount)).toEqual([14516, 14516, 14516, 14516, 14516, 14520]);
    expect(order.tracking.map((t: { status: string }) => t.status)).toEqual(["pending"]);

    // The DB trigger that blocks later price changes was verified against Postgres on Neon; PGlite's socket
    // server drops the connection after a trigger error, so it isn't exercised here.
  });

  it("ignores any price the browser sends", async () => {
    const { product } = await liveProduct(ctx);
    const { auth } = await verifiedStudent(ctx);
    const res = await request(ctx.app).post("/v1/customer/orders").set(auth).send({ ...checkout(product.id), totalAmount: 1, markupPercentage: 0 });
    expect(res.body.data.totalAmount).toBe(87100);
  });

  it("requires a choice when there are several options, and a valid one", async () => {
    const { product } = await liveProduct(ctx);
    const { auth } = await verifiedStudent(ctx);
    const none = await request(ctx.app).post("/v1/customer/orders").set(auth).send(checkout(product.id, { selectedStorage: "" }));
    expect(none.body.error.code).toBe("option_required");
    const bad = await request(ctx.app).post("/v1/customer/orders").set(auth).send(checkout(product.id, { selectedStorage: "1TB" }));
    expect(bad.body.error.code).toBe("invalid_option");
  });

  it("only verified, non-blacklisted customers with no active order can order", async () => {
    const { product, admin } = await liveProduct(ctx);
    const { session } = await signUpStudent(ctx);
    const unverified = await request(ctx.app).post("/v1/customer/orders").set(bearer(session.accessToken)).send(checkout(product.id));
    expect(unverified.status).toBe(403);
    expect((await request(ctx.app).post("/v1/customer/orders").set(admin).send(checkout(product.id))).status).toBe(403);

    const { auth, userId } = await verifiedStudent(ctx, { email: "b@x.pk", phone: "03119998888", universityEmail: "b@pu.edu.pk" });
    expect((await request(ctx.app).post("/v1/customer/orders").set(auth).send(checkout(product.id))).status).toBe(201);
    const second = await request(ctx.app).post("/v1/customer/orders").set(auth).send(checkout(product.id));
    expect(second.body.error.code).toBe("active_order");

    await ctx.prisma.order.updateMany({ where: { customerId: userId }, data: { status: "cancelled" } });
    await ctx.prisma.blacklist.create({ data: { userId, reason: "payment_default" } });
    const blocked = await request(ctx.app).post("/v1/customer/orders").set(auth).send(checkout(product.id));
    expect(blocked.body.error.code).toBe("blacklisted");
  });

  it("can't order a product that's out of stock", async () => {
    const { product, partner } = await liveProduct(ctx);
    await request(ctx.app).patch(`/v1/partner/products/${product.id}/availability`).set(partner).send({ availability: "out_of_stock" });
    const { auth } = await verifiedStudent(ctx);
    expect((await request(ctx.app).post("/v1/customer/orders").set(auth).send(checkout(product.id))).status).toBe(404);
  });
});

describe("payment done → confirmed", () => {
  it("confirms the order, marks installment 1 paid, re-dates the rest, and notifies", async () => {
    const { product } = await liveProduct(ctx);
    const { auth } = await verifiedStudent(ctx);
    const order = (await request(ctx.app).post("/v1/customer/orders").set(auth).send(checkout(product.id))).body.data;
    ctx.messenger.clear();

    const res = await request(ctx.app).post(`/v1/customer/orders/${order.id}/pay`).set(auth).send({ reference: "TRX-12345" });
    expect(res.status).toBe(200);
    const paid = res.body.data;
    expect(paid).toMatchObject({ status: "confirmed", firstInstallmentPaid: true });
    expect(paid.installments[0]).toMatchObject({ status: "paid" });
    expect(paid.payments[0]).toMatchObject({ status: "pending", reference: "TRX-12345", amount: 14516, installmentNumber: 1 });
    expect(paid.tracking.map((t: { status: string }) => t.status)).toEqual(["pending", "confirmed"]);
    const today = pakistanDate(new Date());
    const second = new Date(paid.installments[1].dueDate);
    expect((second.getUTCFullYear() - today.getUTCFullYear()) * 12 + second.getUTCMonth() - today.getUTCMonth()).toBe(1);

    expect(ctx.messenger.emails.some((e) => /confirmed/.test(e.subject))).toBe(true);
    expect(ctx.messenger.emails.some((e) => /New order/.test(e.subject))).toBe(true);

    const again = await request(ctx.app).post(`/v1/customer/orders/${order.id}/pay`).set(auth).send({});
    expect(again.body.error.code).toBe("not_pending");
  });

  it("customers can cancel only before paying", async () => {
    const { product } = await liveProduct(ctx);
    const { auth } = await verifiedStudent(ctx);
    const a = (await request(ctx.app).post("/v1/customer/orders").set(auth).send(checkout(product.id))).body.data;
    expect((await request(ctx.app).post(`/v1/customer/orders/${a.id}/cancel`).set(auth)).body.data.status).toBe("cancelled");
    const b = (await request(ctx.app).post("/v1/customer/orders").set(auth).send(checkout(product.id))).body.data;
    await request(ctx.app).post(`/v1/customer/orders/${b.id}/pay`).set(auth).send({});
    expect((await request(ctx.app).post(`/v1/customer/orders/${b.id}/cancel`).set(auth)).body.error.code).toBe("not_cancellable");
  });

  it("unpaid orders expire after 48 hours", async () => {
    const { product } = await liveProduct(ctx);
    const { auth } = await verifiedStudent(ctx);
    const order = (await request(ctx.app).post("/v1/customer/orders").set(auth).send(checkout(product.id))).body.data;
    expect(await expirePendingOrders(new Date(Date.now() + 47 * 3_600_000))).toBe(0);
    expect(await expirePendingOrders(new Date(Date.now() + 49 * 3_600_000))).toBe(1);
    const after = (await request(ctx.app).get(`/v1/customer/orders/${order.id}`).set(auth)).body.data;
    expect(after).toMatchObject({ status: "cancelled", cancelledReason: "First installment not paid within 48 hours" });
  });

  it("customers only see their own orders", async () => {
    const { product } = await liveProduct(ctx);
    const a = await verifiedStudent(ctx);
    const b = await verifiedStudent(ctx, { email: "b@x.pk", phone: "03119998888", universityEmail: "b@pu.edu.pk" });
    const order = (await request(ctx.app).post("/v1/customer/orders").set(a.auth).send(checkout(product.id))).body.data;
    expect((await request(ctx.app).get(`/v1/customer/orders/${order.id}`).set(b.auth)).status).toBe(404);
    expect((await request(ctx.app).get("/v1/customer/orders").set(b.auth)).body.data).toHaveLength(0);
  });
});

async function confirmedOrder(c: TestCtx) {
  const setup = await liveProduct(c);
  const { auth } = await verifiedStudent(c);
  const order = (await request(c.app).post("/v1/customer/orders").set(auth).send(checkout(setup.product.id))).body.data;
  await request(c.app).post(`/v1/customer/orders/${order.id}/pay`).set(auth).send({ reference: "TRX-1" });
  return { ...setup, auth, order };
}

describe("admin and partner", () => {

  it("admin sees the order with customer details and a payment to review", async () => {
    const { admin, order } = await confirmedOrder(ctx);
    const list = await request(ctx.app).get("/v1/admin/orders?paymentReview=true").set(admin);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).toMatchObject({ id: order.id, customerName: "Ayesha Malik", partnerName: "Hafeez Centre Shop", paymentToReview: true });
    const detail = (await request(ctx.app).get(`/v1/admin/orders/${order.id}`).set(admin)).body.data;
    expect(detail.customer).toMatchObject({ email: "ayesha@example.com", phone: "+923001234567", type: "student" });
    expect(detail.deliveryAddress).toContain("Johar Town");

    const payId = detail.payments[0].id;
    const confirmed = (await request(ctx.app).put(`/v1/admin/payments/${payId}/confirm`).set(admin)).body.data;
    expect(confirmed.paymentToReview).toBe(false);
    expect(confirmed.payments[0].status).toBe("confirmed");
    expect((await request(ctx.app).put(`/v1/admin/payments/${payId}/confirm`).set(admin)).body.error.code).toBe("already_reviewed");
  });

  it("rejecting the first payment cancels the order", async () => {
    const { admin, order, auth } = await confirmedOrder(ctx);
    const payId = (await request(ctx.app).get(`/v1/admin/orders/${order.id}`).set(admin)).body.data.payments[0].id;
    expect((await request(ctx.app).put(`/v1/admin/payments/${payId}/reject`).set(admin).send({})).status).toBe(400);
    await request(ctx.app).put(`/v1/admin/payments/${payId}/reject`).set(admin).send({ reason: "No transfer found." });
    const mine = (await request(ctx.app).get(`/v1/customer/orders/${order.id}`).set(auth)).body.data;
    expect(mine).toMatchObject({ status: "cancelled", firstInstallmentPaid: false });
    expect(mine.installments[0].status).toBe("pending");
    expect(ctx.messenger.sms.at(-1)?.body).toContain("No transfer found.");
  });

  it("partner sees no customer data and moves the order forward in order", async () => {
    const { partner, admin, order } = await confirmedOrder(ctx);
    const list = await request(ctx.app).get("/v1/partner/orders").set(partner);
    expect(list.body.data).toHaveLength(1);
    const p = list.body.data[0];
    expect(p.sourceBy).toBeTruthy();
    const json = JSON.stringify(p);
    for (const secret of ["Ayesha", "ayesha@example.com", "+923001234567", "Johar Town", "deliveryAddress", "customer"]) {
      expect(json).not.toContain(secret);
    }

    expect((await request(ctx.app).put(`/v1/partner/orders/${order.id}/status`).set(partner).send({ status: "delivered" })).status).toBe(409);
    expect((await request(ctx.app).put(`/v1/partner/orders/${order.id}/status`).set(partner).send({ status: "preparing" })).status).toBe(200);
    expect((await request(ctx.app).put(`/v1/partner/orders/${order.id}/status`).set(partner).send({ status: "ready_for_pickup" })).status).toBe(200);
    expect((await request(ctx.app).put(`/v1/admin/orders/${order.id}/status`).set(admin).send({ status: "delivered" })).status).toBe(409);
    expect((await request(ctx.app).put(`/v1/admin/orders/${order.id}/status`).set(admin).send({ status: "in_transit" })).status).toBe(200);
    const done = (await request(ctx.app).put(`/v1/admin/orders/${order.id}/status`).set(admin).send({ status: "delivered", notes: "Handed to customer" })).body.data;
    expect(done.tracking.map((t: { status: string; by: string }) => `${t.status}:${t.by}`)).toEqual([
      "pending:system",
      "confirmed:system",
      "preparing:partner",
      "ready_for_pickup:partner",
      "in_transit:admin",
      "delivered:admin",
    ]);
    expect(ctx.messenger.emails.at(-1)?.subject).toContain("Delivered");
  });

  it("partners don't see unpaid (pending) orders or other partners' orders", async () => {
    const { product, partner } = await liveProduct(ctx);
    const { auth } = await verifiedStudent(ctx);
    await request(ctx.app).post("/v1/customer/orders").set(auth).send(checkout(product.id));
    expect((await request(ctx.app).get("/v1/partner/orders").set(partner)).body.data).toHaveLength(0);
    const other = await staff(ctx, "partner", "other@test.pk");
    expect((await request(ctx.app).get("/v1/partner/orders").set(other)).body.data).toHaveLength(0);
  });
});

type Order = { status: string; installments: { number: number; status: string; paidAt: string | null }[]; payments: { id: string; status: string; hasReceipt: boolean; installmentNumber: number; amount: number }[] };

const payMonth = (auth: Headers, orderId: string, number: number) =>
  request(ctx.app).post(`/v1/customer/orders/${orderId}/installments/${number}/pay`).set(auth).field("reference", `TRX-M${number}`).attach("file", PNG, "receipt.png");

describe("monthly payments", () => {
  it("customer uploads a receipt, admin opens it and confirms → installment paid", async () => {
    const { auth, admin, partner, order } = await confirmedOrder(ctx);
    const res = await payMonth(auth, order.id, 2);
    expect(res.status).toBe(201);
    const sent = res.body.data as Order;
    expect(sent.installments[1]!.status).toBe("pending"); // not paid until an admin confirms it
    const payment = sent.payments.at(-1)!;
    expect(payment).toMatchObject({ installmentNumber: 2, status: "pending", amount: 14516, reference: "TRX-M2", hasReceipt: true });
    expect(JSON.stringify(sent)).not.toContain("mem:"); // storage keys never leave the API
    expect([...ctx.storage.files.keys()]).toEqual([`mem:receipts/${order.id}/1`]);

    const link = `/v1/admin/payments/${payment.id}/receipt`;
    expect((await request(ctx.app).get(link).set(admin)).body.data.url).toContain("signed=1");
    expect((await request(ctx.app).get(link).set(auth)).status).toBe(403);
    expect((await request(ctx.app).get(link).set(partner)).status).toBe(403);
    expect((await request(ctx.app).get(`/v1/admin/payments/${sent.payments[0]!.id}/receipt`).set(admin)).status).toBe(404);

    const done = (await request(ctx.app).put(`/v1/admin/payments/${payment.id}/confirm`).set(admin)).body.data as Order;
    expect(done.installments[1]!.status).toBe("paid");
    expect(done.installments[1]!.paidAt).toBeTruthy();
    expect(done.status).toBe("confirmed");
    expect(ctx.messenger.emails.at(-1)?.text).toContain("installment 2 of 6");
    expect((await payMonth(auth, order.id, 2)).body.error.code).toBe("already_paid");
  });

  it("needs a real image, the right order, and one submission at a time", async () => {
    const { auth, order } = await confirmedOrder(ctx);
    const url = `/v1/customer/orders/${order.id}/installments/2/pay`;
    expect((await request(ctx.app).post(url).set(auth).send({ reference: "x" })).body.error.code).toBe("invalid_upload");
    expect((await request(ctx.app).post(url).set(auth).attach("file", Buffer.from("not an image"), "a.png")).body.error.code).toBe("invalid_upload");
    expect((await payMonth(auth, order.id, 3)).body.error.code).toBe("pay_in_order");
    expect((await payMonth(auth, order.id, 1)).body.error.code).toBe("already_paid");
    expect((await payMonth(auth, order.id, 9)).status).toBe(404);

    const both = await Promise.all([payMonth(auth, order.id, 2), payMonth(auth, order.id, 2)]);
    expect(both.map((r) => r.status).toSorted()).toEqual([201, 409]);
    expect((await payMonth(auth, order.id, 2)).body.error.code).toBe("in_review");
    expect((await payMonth(auth, order.id, 3)).status).toBe(201); // paying ahead is fine
  });

  it("only the order's owner can pay, and only once the order is confirmed", async () => {
    const { product, order } = await confirmedOrder(ctx);
    const b = await verifiedStudent(ctx, { email: "b@x.pk", phone: "03119998888", universityEmail: "b@pu.edu.pk" });
    expect((await payMonth(b.auth, order.id, 2)).status).toBe(404);
    const pending = (await request(ctx.app).post("/v1/customer/orders").set(b.auth).send(checkout(product.id))).body.data;
    expect((await payMonth(b.auth, pending.id, 2)).body.error.code).toBe("not_payable");
    expect(ctx.storage.files.size).toBe(0);
  });

  it("a rejected receipt keeps the order, a late installment stays late, and can be sent again with its fee", async () => {
    const { auth, admin, order } = await confirmedOrder(ctx);
    await ctx.prisma.installment.updateMany({ where: { orderId: order.id, installmentNumber: 2 }, data: { status: "late", lateFee: 500 } });
    const payment = ((await payMonth(auth, order.id, 2)).body.data as Order).payments.at(-1)!;
    expect(payment.amount).toBe(15016);
    const after = (await request(ctx.app).put(`/v1/admin/payments/${payment.id}/reject`).set(admin).send({ reason: "Receipt is unreadable." })).body.data as Order;
    expect(after.status).toBe("confirmed");
    expect(after.installments[1]!.status).toBe("late");
    expect(ctx.messenger.sms.at(-1)?.body).toContain("Receipt is unreadable.");
    expect((await payMonth(auth, order.id, 2)).status).toBe(201);
  });

  it("completes the order when delivered and every payment is confirmed", async () => {
    const { auth, admin, order } = await confirmedOrder(ctx);
    for (let n = 2; n <= 6; n++) expect((await payMonth(auth, order.id, n)).status).toBe(201);
    await ctx.prisma.order.update({ where: { id: order.id }, data: { status: "in_transit" } });
    const payments = await ctx.prisma.payment.findMany({ where: { orderId: order.id }, orderBy: { createdAt: "asc" } });
    // All but the first payment confirmed, then delivered: installment 1 is "paid" but still unchecked.
    for (const p of payments.slice(1)) await request(ctx.app).put(`/v1/admin/payments/${p.id}/confirm`).set(admin);
    const delivered = (await request(ctx.app).put(`/v1/admin/orders/${order.id}/status`).set(admin).send({ status: "delivered" })).body.data as Order;
    expect(delivered.status).toBe("delivered");
    const done = (await request(ctx.app).put(`/v1/admin/payments/${payments[0]!.id}/confirm`).set(admin)).body.data;
    expect(done.status).toBe("completed");
    expect(done.tracking.at(-1)).toMatchObject({ status: "completed", by: "system" });
  });

  it("completes on delivery when everything was paid early", async () => {
    const { admin, order } = await confirmedOrder(ctx);
    await ctx.prisma.installment.updateMany({ where: { orderId: order.id }, data: { status: "paid" } });
    await ctx.prisma.payment.updateMany({ where: { orderId: order.id }, data: { status: "confirmed" } });
    await ctx.prisma.order.update({ where: { id: order.id }, data: { status: "in_transit" } });
    const done = (await request(ctx.app).put(`/v1/admin/orders/${order.id}/status`).set(admin).send({ status: "delivered" })).body.data;
    expect(done.status).toBe("completed");
  });

  it("the first payment can include a receipt too", async () => {
    const { product } = await liveProduct(ctx);
    const { auth } = await verifiedStudent(ctx);
    const order = (await request(ctx.app).post("/v1/customer/orders").set(auth).send(checkout(product.id))).body.data;
    const paid = (await request(ctx.app).post(`/v1/customer/orders/${order.id}/pay`).set(auth).field("reference", "TRX-1").attach("file", PNG, "r.png")).body.data;
    expect(paid).toMatchObject({ status: "confirmed" });
    expect(paid.payments[0]).toMatchObject({ hasReceipt: true, reference: "TRX-1" });
  });
});

describe("admin summary", () => {
  it("counts what needs attention, admins only", async () => {
    const { admin, partner, order } = await confirmedOrder(ctx);
    const s = (await request(ctx.app).get("/v1/admin/summary").set(admin)).body.data;
    expect(s).toMatchObject({ paymentsToReview: 1, ordersNew: 1, liveProducts: 1, verifiedCustomers: 1, activePartners: 1, orderValue: 87100 });
    expect(s.recentOrders[0].id).toBe(order.id);
    expect((await request(ctx.app).get("/v1/admin/summary").set(partner)).status).toBe(403);
    expect((await request(ctx.app).get("/v1/partner/stats").set(partner)).body.data.ordersToPrepare).toBe(1);
  });
});
