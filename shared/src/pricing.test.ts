import { describe, expect, it } from "vitest";
import { calculateOrderPricing } from "./pricing.js";

describe("calculateOrderPricing", () => {
  it("matches the worked example in docs/database.md (student, Rs. 80,000, 6 months)", () => {
    const p = calculateOrderPricing(80_000, "student", 6);
    expect(p.markupAmount).toBe(5_600);
    expect(p.totalAmount).toBe(87_100);
    expect(p.monthlyAmount).toBe(14_516);
    expect(p.installments).toEqual([14_516, 14_516, 14_516, 14_516, 14_516, 14_520]);
  });

  it("applies 10% markup for general public", () => {
    const p = calculateOrderPricing(50_000, "general", 3);
    expect(p.markupPercentage).toBe(10);
    expect(p.totalAmount).toBe(50_000 + 5_000 + 1_500);
  });

  it("installments always sum to the total", () => {
    for (const price of [50_000, 63_333, 77_777, 99_999, 100_000]) {
      for (const type of ["student", "general"] as const) {
        for (const plan of [3, 6]) {
          const p = calculateOrderPricing(price, type, plan);
          expect(p.installments).toHaveLength(plan);
          expect(p.installments.reduce((a, b) => a + b, 0)).toBe(p.totalAmount);
          expect(p.installments.every(Number.isInteger)).toBe(true);
        }
      }
    }
  });

  it("rejects invalid plans and prices", () => {
    expect(() => calculateOrderPricing(80_000, "student", 4)).toThrow(RangeError);
    expect(() => calculateOrderPricing(80_000.5, "student", 3)).toThrow(RangeError);
    expect(() => calculateOrderPricing(0, "general", 3)).toThrow(RangeError);
  });
});
