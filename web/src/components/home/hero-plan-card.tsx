"use client";

import { Info } from "lucide-react";
import { useState } from "react";
import { calculateOrderPricing, formatRupees, type InstallmentPlan } from "@qisttech/shared";
import { cn } from "@/lib/utils";
import { LaptopIllustration } from "./laptop-illustration";

const EXAMPLE_PRICE = 80_000;

/** The hero's example: a Rs. 80,000 laptop on the student plan, computed with the real pricing rules. */
export function HeroPlanCard() {
  const [plan, setPlan] = useState<InstallmentPlan>(6);
  const quote = calculateOrderPricing(EXAMPLE_PRICE, "student", plan);

  return (
    <div className="relative">
      {/* soft indigo shape behind the card */}
      <div className="absolute -inset-6 -z-10 rounded-[3rem] bg-secondary sm:-inset-10" aria-hidden />
      <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="grid items-center gap-4 sm:grid-cols-[1fr_1.1fr]">
          <LaptopIllustration className="mx-auto w-full max-w-60" />
          <div className="flex flex-col gap-3">
            <p className="text-2xl font-bold tabular-nums">{formatRupees(EXAMPLE_PRICE)}</p>
            <div role="radiogroup" aria-label="Example plan length" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
              {([3, 6] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={plan === p}
                  onClick={() => setPlan(p)}
                  className={cn(
                    "h-9 rounded-md text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                    plan === p ? "bg-primary text-primary-foreground shadow-sm" : "text-foreground hover:bg-card",
                  )}
                >
                  {p} months
                </button>
              ))}
            </div>
            <p className="text-3xl font-bold text-primary tabular-nums" aria-live="polite">
              {formatRupees(quote.monthlyAmount)}
              <span className="text-base font-medium"> / month</span>
            </p>
            <p className="font-semibold">Student plan</p>
          </div>
        </div>
        <p className="mt-4 flex items-center justify-center gap-2 border-t pt-4 text-sm text-muted-foreground">
          <Info className="size-4 text-primary" aria-hidden /> First installment paid upfront · total {formatRupees(quote.totalAmount)}
        </p>
      </div>
    </div>
  );
}
