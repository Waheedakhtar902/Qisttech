import { addMonths } from "../modules/orders/order.service.js";
import { createStaff, type TestCtx } from "./setup.js";

/**
 * A delivered 3-month order with an admin, a partner, and a customer with a guarantor:
 * installment 1 paid, 2 due on `due`, 3 a month later.
 */
export async function seedDeliveredOrder(ctx: TestCtx, { due, guarantor = true }: { due: Date; guarantor?: boolean }) {
  const { prisma } = ctx;
  await createStaff(ctx, "admin", "admin@test.pk");
  const shop = await createStaff(ctx, "partner", "shop@test.pk");
  const partner = await prisma.partner.findUniqueOrThrow({ where: { userId: shop.id } });
  const customer = await prisma.user.create({
    data: {
      fullName: "Ayesha Malik",
      email: "ayesha@example.com",
      phone: "+923001234567",
      passwordHash: "x",
      role: "customer_student",
      verificationStatus: "approved",
      ...(guarantor ? { guarantor: { create: { fullName: "Imran Malik", cnicNumber: "35202-1234567-1", phone: "+923007654321", relationship: "Father" } } } : {}),
    },
  });
  const product = await prisma.product.create({
    data: { partnerId: partner.id, name: "Dell Latitude 5420", category: "laptop", condition: "grade_a", price: 80000, images: ["a", "b", "c", "d"], approvalStatus: "approved" },
  });
  const order = await prisma.order.create({
    data: {
      customerId: customer.id, productId: product.id, partnerId: partner.id, customerType: "student",
      productPriceAtOrder: 80000, markupPercentage: 7, markupAmount: 5600, serviceFee: 1500, totalAmount: 87100,
      installmentPlan: 3, monthlyAmount: 29033, deliveryAddress: "Lahore", status: "delivered", firstInstallmentPaid: true, expiresAt: due,
      installments: {
        create: [
          { installmentNumber: 1, amount: 29033, dueDate: addMonths(due, -1), status: "paid" },
          { installmentNumber: 2, amount: 29033, dueDate: due },
          { installmentNumber: 3, amount: 29034, dueDate: addMonths(due, 1) },
        ],
      },
    },
    include: { installments: { orderBy: { installmentNumber: "asc" } } },
  });
  return { customer, order, second: order.installments[1]! };
}
