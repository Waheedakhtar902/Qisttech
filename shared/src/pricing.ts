import { MARKUP_PERCENTAGE, SERVICE_FEE } from "./constants.js";
import { INSTALLMENT_PLANS, type CustomerType, type InstallmentPlan } from "./enums.js";

export interface OrderPricing {
  productPrice: number;
  markupPercentage: number;
  markupAmount: number;
  serviceFee: number;
  totalAmount: number;
  installmentPlan: InstallmentPlan;
  /** Amount of installments 1..n-1 (the "monthly amount" shown to customers). */
  monthlyAmount: number;
  /** Amount of every installment, in order. The last one absorbs the remainder. */
  installments: number[];
}

export function isInstallmentPlan(value: number): value is InstallmentPlan {
  return (INSTALLMENT_PLANS as readonly number[]).includes(value);
}

/**
 * Calculates the locked price breakdown for an order.
 * All amounts are whole rupees. See CLAUDE.md "Pricing Formula".
 */
export function calculateOrderPricing(
  productPrice: number,
  customerType: CustomerType,
  plan: number,
): OrderPricing {
  if (!Number.isSafeInteger(productPrice) || productPrice <= 0) {
    throw new RangeError("productPrice must be a positive whole number of rupees");
  }
  if (!isInstallmentPlan(plan)) {
    throw new RangeError("plan must be 3 or 6");
  }

  const markupPercentage = MARKUP_PERCENTAGE[customerType];
  const markupAmount = Math.round((productPrice * markupPercentage) / 100);
  const totalAmount = productPrice + markupAmount + SERVICE_FEE;

  const monthlyAmount = Math.floor(totalAmount / plan);
  const lastAmount = totalAmount - monthlyAmount * (plan - 1);
  const installments = [...Array<number>(plan - 1).fill(monthlyAmount), lastAmount];

  return {
    productPrice,
    markupPercentage,
    markupAmount,
    serviceFee: SERVICE_FEE,
    totalAmount,
    installmentPlan: plan,
    monthlyAmount,
    installments,
  };
}
