import { Info } from "lucide-react";
import { MARKUP_PERCENTAGE, SERVICE_FEE, calculateOrderPricing, formatRupees } from "@qisttech/shared";

const EXAMPLE = 80_000;

// Every number on this section comes from the same pricing code the checkout uses.
const rows = [
  { label: "Students", type: "student" as const },
  { label: "Everyone else", type: "general" as const },
].map(({ label, type }) => ({
  label,
  three: calculateOrderPricing(EXAMPLE, type, 3),
  six: calculateOrderPricing(EXAMPLE, type, 6),
}));

export function Pricing() {
  return (
    <section aria-labelledby="pricing-title" className="rounded-2xl bg-secondary/70 p-6 sm:p-8">
      <div className="grid gap-8 lg:grid-cols-[1fr_2fr] lg:items-center">
        <div className="flex flex-col gap-3 lg:border-r lg:border-primary/15 lg:pr-8">
          <h2 id="pricing-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
            Simple &amp; transparent pricing
          </h2>
          <p className="text-[15px] leading-relaxed">
            Price + {MARKUP_PERCENTAGE.student}% markup + {formatRupees(SERVICE_FEE)} fee = total ÷ 3 or 6
          </p>
          <p className="text-sm text-muted-foreground">
            Students pay {MARKUP_PERCENTAGE.student}% markup, everyone else {MARKUP_PERCENTAGE.general}%.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full min-w-[480px] text-sm">
              <caption className="sr-only">Monthly payments for a {formatRupees(EXAMPLE)} laptop</caption>
              <thead>
                <tr className="border-b bg-muted/50 text-left">
                  <th scope="col" className="px-4 py-3 font-semibold">For a {formatRupees(EXAMPLE)} laptop</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Total price</th>
                  <th scope="col" className="px-4 py-3 font-semibold">3 months</th>
                  <th scope="col" className="px-4 py-3 font-semibold">6 months</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {rows.map((r) => (
                  <tr key={r.label} className="border-b last:border-0">
                    <th scope="row" className="px-4 py-3 text-left font-normal">
                      {r.label}
                    </th>
                    <td className="px-4 py-3 font-semibold">{formatRupees(r.six.totalAmount)}</td>
                    <td className="px-4 py-3">{formatRupees(r.three.monthlyAmount)} / mo</td>
                    <td className="px-4 py-3">{formatRupees(r.six.monthlyAmount)} / mo</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Info className="size-4 shrink-0 text-primary" aria-hidden /> No interest surprises. Your total is fixed the day you order.
          </p>
        </div>
      </div>
    </section>
  );
}
