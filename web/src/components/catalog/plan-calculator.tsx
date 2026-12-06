"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MARKUP_PERCENTAGE, SERVICE_FEE, formatRupees, type InstallmentPlan, type ProductPlans } from "@qisttech/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api, errorMessage, unwrap } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";
import { cn } from "@/lib/utils";

/**
 * Monthly plans for this product, priced by the API for the signed-in customer's type
 * (markup is never chosen by the browser). Visitors are invited to sign up (FR-05).
 */
export function PlanCalculator({ productId }: { productId: string }) {
  const { status, session } = useAuth();
  const [plans, setPlans] = useState<ProductPlans | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<InstallmentPlan>(6);

  useEffect(() => {
    if (status !== "authenticated") return;
    let cancelled = false;
    unwrap<ProductPlans>(api.get(`/catalog/products/${productId}/plans`))
      .then((p) => !cancelled && setPlans(p))
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [status, productId]);

  if (status === "loading") return <Skeleton className="h-64 rounded-xl" />;

  if (status === "anonymous") {
    const next = encodeURIComponent(`/products/${productId}`);
    return (
      <Card className="border-primary/30 bg-secondary/40">
        <CardHeader>
          <CardTitle>See your monthly plan</CardTitle>
          <CardDescription>
            Pay over 3 or 6 months. Students pay {MARKUP_PERCENTAGE.student}% markup, everyone else {MARKUP_PERCENTAGE.general}%, plus a{" "}
            {formatRupees(SERVICE_FEE)} service fee. Create a free account to see your exact amounts.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/signup">Create account</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/login?next=${next}`}>Sign in</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }
  if (!plans) return <Skeleton className="h-64 rounded-xl" />;

  const quote = plans.plans.find((p) => p.plan === selected) ?? plans.plans[0]!;
  const verified = session?.user.verified ?? false;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Choose your plan</CardTitle>
        <CardDescription>
          {plans.customerType === "student" ? "Student" : "Standard"} pricing · first installment paid when you order
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div role="radiogroup" aria-label="Installment plan" className="grid grid-cols-2 gap-3">
          {plans.plans.map((p) => {
            const active = p.plan === selected;
            return (
              <button
                key={p.plan}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelected(p.plan)}
                className={cn(
                  "flex flex-col items-start gap-1 rounded-lg border-2 p-3 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                  active ? "border-primary bg-secondary/60" : "hover:border-primary/40",
                )}
              >
                <span className="text-sm text-muted-foreground">{p.plan} months</span>
                <span className="text-xl font-bold tabular-nums text-primary">{formatRupees(p.monthlyAmount)}</span>
                <span className="text-xs text-muted-foreground">per month</span>
              </button>
            );
          })}
        </div>

        <dl className="grid gap-1.5 rounded-lg bg-muted p-3 text-sm">
          <Line label="Cash price" value={formatRupees(plans.productPrice)} />
          <Line label={`Markup (${plans.markupPercentage}%)`} value={formatRupees(plans.markupAmount)} />
          <Line label="Service fee" value={formatRupees(plans.serviceFee)} />
          <Line label="Total" value={formatRupees(quote.totalAmount)} strong />
          {quote.lastAmount !== quote.monthlyAmount && (
            <p className="pt-1 text-xs text-muted-foreground">
              {quote.plan - 1} payments of {formatRupees(quote.monthlyAmount)}, last payment {formatRupees(quote.lastAmount)} (rounding).
            </p>
          )}
        </dl>

        {verified ? (
          <Button size="lg" className="h-11 text-base" asChild>
            <Link href={`/checkout/${productId}?plan=${selected}`}>Buy on {selected}-month plan</Link>
          </Button>
        ) : (
          <Button size="lg" disabled>
            Verify your account to order
          </Button>
        )}
        {!verified && (
          <p className="text-sm text-muted-foreground">
            You&apos;ll need a verified account to order.{" "}
            <Link href="/account" className="font-medium text-primary underline underline-offset-4">
              Finish verification
            </Link>
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-4", strong && "border-t pt-1.5 font-semibold")}>
      <dt className={strong ? undefined : "text-muted-foreground"}>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
