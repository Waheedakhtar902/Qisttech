"use client";

import { ArrowLeft, Lock, MapPin, ShieldCheck, User } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CONDITION_LABELS,
  PENDING_ORDER_EXPIRY_HOURS,
  checkoutSchema,
  formatRupees,
  type AccountMe,
  type CatalogProductDetail,
  type CustomerOrder,
  type InstallmentPlan,
  type ProductPlans,
} from "@qisttech/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { api, apiErrorOf, errorField, errorMessage, unwrap } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";
import { cn } from "@/lib/utils";

interface Loaded {
  product: CatalogProductDetail;
  me: AccountMe;
  plans: ProductPlans;
}

export function Checkout() {
  const { productId } = useParams<{ productId: string }>();
  const initialPlan = useSearchParams().get("plan") === "3" ? 3 : 6;
  const router = useRouter();
  const { status, session } = useAuth();

  const [data, setData] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [plan, setPlan] = useState<InstallmentPlan>(initialPlan);
  const [form, setForm] = useState({ address: "", area: "", deliveryNotes: "", selectedColor: "", selectedStorage: "", selectedRam: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<{ message: string; orderId?: string } | null>(null);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    if (status === "anonymous") router.replace(`/login?next=${encodeURIComponent(`/checkout/${productId}?plan=${initialPlan}`)}`);
    if (status !== "authenticated") return;
    let cancelled = false;
    Promise.all([
      unwrap<CatalogProductDetail>(api.get(`/catalog/products/${productId}`)),
      unwrap<AccountMe>(api.get("/account/me")),
      unwrap<ProductPlans>(api.get(`/catalog/products/${productId}/plans`)),
    ])
      .then(([product, me, plans]) => {
        if (cancelled) return;
        setData({ product, me, plans });
        // Pre-select options when there's only one choice.
        setForm((f) => ({
          ...f,
          selectedColor: product.colorOptions.length === 1 ? product.colorOptions[0]! : f.selectedColor,
          selectedStorage: product.storageOptions.length === 1 ? product.storageOptions[0]! : f.selectedStorage,
          selectedRam: product.ramOptions.length === 1 ? product.ramOptions[0]! : f.selectedRam,
        }));
      })
      .catch((err) => !cancelled && setLoadError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [status, productId, initialPlan, router]);

  if (loadError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{loadError}</AlertDescription>
      </Alert>
    );
  }
  if (!data) return <Skeleton className="h-[32rem] rounded-2xl" />;

  const { product, me, plans } = data;
  if (me.verificationStatus !== "approved" || !session?.user.verified) {
    return (
      <Alert>
        <ShieldCheck />
        <AlertTitle>Verify your account to order</AlertTitle>
        <AlertDescription>
          You can order once our team has verified your account.{" "}
          <Link href="/account" className="font-medium text-primary underline underline-offset-4">
            Go to verification
          </Link>
        </AlertDescription>
      </Alert>
    );
  }

  const quote = plans.plans.find((p) => p.plan === plan) ?? plans.plans[0]!;
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    const bodyIn = { productId, plan, ...form };
    const parsed = checkoutSchema.safeParse(bodyIn);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0])] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setPlacing(true);
    try {
      const order = await unwrap<CustomerOrder>(api.post("/customer/orders", bodyIn));
      router.push(`/orders/${order.id}`);
    } catch (err) {
      const field = errorField(err);
      if (field) setErrors({ [field]: errorMessage(err) });
      const details = apiErrorOf(err)?.details as { orderId?: string } | undefined;
      setSubmitError({ message: errorMessage(err), orderId: details?.orderId });
      setPlacing(false);
    }
  }

  const optionSelect = (key: "selectedColor" | "selectedStorage" | "selectedRam", label: string, options: string[]) =>
    options.length > 0 && (
      <Field data-invalid={!!errors[key]}>
        <FieldLabel htmlFor={key}>{label}</FieldLabel>
        <Select value={form[key]} onValueChange={(v) => set(key, v)}>
          <SelectTrigger id={key} className="h-11 w-full" aria-invalid={!!errors[key]}>
            <SelectValue placeholder={`Choose ${label.toLowerCase()}`} />
          </SelectTrigger>
          <SelectContent>
            {options.map((o) => (
              <SelectItem key={o} value={o}>
                {o}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldError>{errors[key]}</FieldError>
      </Field>
    );

  return (
    <form onSubmit={placeOrder} noValidate className="flex flex-col gap-6">
      <Button variant="ghost" size="sm" className="self-start" asChild>
        <Link href={`/products/${productId}`}>
          <ArrowLeft /> Back to product
        </Link>
      </Button>
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Checkout</h1>
        <p className="text-muted-foreground">Check your details, choose your plan, then pay the first installment.</p>
      </div>

      {submitError && (
        <Alert variant="destructive">
          <AlertDescription>
            {submitError.message}{" "}
            {submitError.orderId && (
              <Link href={`/orders/${submitError.orderId}`} className="font-medium underline underline-offset-4">
                View that order
              </Link>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="size-5 text-primary" aria-hidden /> Your details
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <Detail label="Full name" value={me.fullName} />
                <Detail label="Mobile" value={me.phone} />
                <Detail label="Email" value={me.email} />
                {me.student && <Detail label="University" value={me.student.universityName} />}
              </dl>
              <p className="mt-4 text-xs text-muted-foreground">From your verified account. Contact us to change them.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="size-5 text-primary" aria-hidden /> Delivery address
              </CardTitle>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field data-invalid={!!errors.address}>
                  <FieldLabel htmlFor="address">House / street</FieldLabel>
                  <Input id="address" className="h-11" autoComplete="street-address" placeholder="e.g. House 12, Street 4, Block C" value={form.address} aria-invalid={!!errors.address} onChange={(e) => set("address", e.target.value)} />
                  <FieldError>{errors.address}</FieldError>
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field data-invalid={!!errors.area}>
                    <FieldLabel htmlFor="area">Area / society</FieldLabel>
                    <Input id="area" className="h-11" placeholder="e.g. Johar Town" value={form.area} aria-invalid={!!errors.area} onChange={(e) => set("area", e.target.value)} />
                    <FieldError>{errors.area}</FieldError>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="city">City</FieldLabel>
                    <Input id="city" className="h-11" value="Lahore" readOnly disabled />
                    <FieldDescription>We deliver in Lahore only, for now.</FieldDescription>
                  </Field>
                </div>
                <Field>
                  <FieldLabel htmlFor="notes">Delivery notes (optional)</FieldLabel>
                  <Textarea id="notes" rows={2} placeholder="Landmark, best time to deliver…" value={form.deliveryNotes} onChange={(e) => set("deliveryNotes", e.target.value)} />
                </Field>
              </FieldGroup>
            </CardContent>
          </Card>

          {(product.colorOptions.length > 0 || product.storageOptions.length > 0 || product.ramOptions.length > 0) && (
            <Card>
              <CardHeader>
                <CardTitle>Options</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-3">
                  {optionSelect("selectedColor", "Color", product.colorOptions)}
                  {optionSelect("selectedStorage", "Storage", product.storageOptions)}
                  {optionSelect("selectedRam", "RAM", product.ramOptions)}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Plan</CardTitle>
            </CardHeader>
            <CardContent>
              <div role="radiogroup" aria-label="Installment plan" className="grid grid-cols-2 gap-3">
                {plans.plans.map((p) => (
                  <button
                    key={p.plan}
                    type="button"
                    role="radio"
                    aria-checked={plan === p.plan}
                    onClick={() => setPlan(p.plan)}
                    className={cn(
                      "flex flex-col items-start gap-1 rounded-lg border-2 p-4 text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                      plan === p.plan ? "border-primary bg-secondary/60" : "hover:border-primary/40",
                    )}
                  >
                    <span className="text-sm text-muted-foreground">{p.plan} months</span>
                    <span className="text-2xl font-bold text-primary tabular-nums">{formatRupees(p.monthlyAmount)}</span>
                    <span className="text-xs text-muted-foreground">per month</span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <aside className="lg:sticky lg:top-24">
          <Card>
            <CardHeader>
              <CardTitle>Order summary</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex gap-3">
                <div className="relative size-20 shrink-0 overflow-hidden rounded-lg border bg-card">
                  <Image src={product.image} alt="" fill sizes="80px" className="object-contain p-1" />
                </div>
                <div className="flex min-w-0 flex-col">
                  <span className="font-semibold leading-snug">{product.name}</span>
                  <span className="text-xs text-muted-foreground">{CONDITION_LABELS[product.condition]}</span>
                </div>
              </div>
              <dl className="grid gap-1.5 border-t pt-4 text-sm">
                <Line label="Cash price" value={formatRupees(plans.productPrice)} />
                <Line label={`Markup (${plans.markupPercentage}%)`} value={formatRupees(plans.markupAmount)} />
                <Line label="Service fee" value={formatRupees(plans.serviceFee)} />
                <Line label="Total" value={formatRupees(quote.totalAmount)} strong />
                <Line label={`${quote.plan} monthly payments`} value={`${formatRupees(quote.monthlyAmount)}`} />
              </dl>
              <div className="rounded-lg bg-secondary/70 p-3">
                <p className="text-sm text-muted-foreground">Pay now (1st installment)</p>
                <p className="text-2xl font-bold text-primary tabular-nums">{formatRupees(quote.monthlyAmount)}</p>
                <p className="text-xs text-muted-foreground">By bank transfer, within {PENDING_ORDER_EXPIRY_HOURS} hours.</p>
              </div>
              <Button type="submit" size="lg" className="h-12 text-base" disabled={placing}>
                {placing ? <Spinner /> : <Lock aria-hidden />}
                Place order
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                By placing your order you agree to our{" "}
                <Link href="/terms" className="underline underline-offset-4">
                  Terms
                </Link>
                . Your price is locked now.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </form>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium break-words">{value}</dd>
    </div>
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
