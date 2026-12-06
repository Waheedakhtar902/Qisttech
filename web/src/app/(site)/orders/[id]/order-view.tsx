"use client";

import { ArrowLeft, Building2, CheckCircle2, Clock, Copy, PartyPopper } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CONDITION_LABELS, formatRupees, type CustomerOrder } from "@qisttech/shared";
import { OrderStatusBadge, OrderTimeline } from "@/components/orders/order-status";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, errorMessage, unwrap } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

const dateFmt = (iso: string) => new Date(iso).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });

export function OrderView() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { status } = useAuth();
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [justConfirmed, setJustConfirmed] = useState(false);

  useEffect(() => {
    if (status === "anonymous") router.replace(`/login?next=/orders/${id}`);
    if (status !== "authenticated") return;
    let cancelled = false;
    unwrap<CustomerOrder>(api.get(`/customer/orders/${id}`))
      .then((o) => !cancelled && setOrder(o))
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [status, id, router]);

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }
  if (!order) return <Skeleton className="h-96 rounded-2xl" />;

  const first = order.installments[0]!;
  const nextDue = order.installments.find((i) => i.status !== "paid");
  const paymentInReview = order.payments.some((p) => p.status === "pending");

  return (
    <div className="flex flex-col gap-6">
      <Button variant="ghost" size="sm" className="self-start" asChild>
        <Link href="/orders">
          <ArrowLeft /> My orders
        </Link>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Order {order.reference}</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{order.product.name}</h1>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      {justConfirmed && order.status === "confirmed" && (
        <Alert className="border-success/30 bg-success-muted">
          <PartyPopper className="text-success" />
          <AlertTitle className="text-success">Order confirmed!</AlertTitle>
          <AlertDescription>
            Thank you. The shop is preparing your {order.product.name}. We&apos;ll check your payment and keep you updated by SMS and
            email.
          </AlertDescription>
        </Alert>
      )}

      {order.status === "pending" ? (
        <PaymentPanel
          order={order}
          onPaid={(o) => {
            setOrder(o);
            setJustConfirmed(true);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          onCancelled={setOrder}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <div className="flex flex-col gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Payment schedule</CardTitle>
                <CardDescription>
                  {nextDue && order.status !== "cancelled"
                    ? `Next payment ${formatRupees(nextDue.amount)} due ${dateFmt(nextDue.dueDate)}, by bank transfer.`
                    : "All installments."}
                </CardDescription>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>Due</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="tabular-nums">
                    {order.installments.map((i) => (
                      <TableRow key={i.id}>
                        <TableCell>{i.number}</TableCell>
                        <TableCell>{dateFmt(i.dueDate)}</TableCell>
                        <TableCell className="text-right">{formatRupees(i.amount + i.lateFee)}</TableCell>
                        <TableCell>
                          {i.status === "paid" ? (
                            <span className="inline-flex items-center gap-1 text-success">
                              <CheckCircle2 className="size-4" aria-hidden /> Paid
                              {i.number === 1 && paymentInReview && <span className="text-xs text-muted-foreground">(being checked)</span>}
                            </span>
                          ) : (
                            <span className="text-muted-foreground capitalize">{i.status}</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Delivery</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-muted-foreground">Address</p>
                  <p className="font-medium">{order.deliveryAddress}</p>
                  {order.deliveryNotes && <p className="text-muted-foreground">{order.deliveryNotes}</p>}
                </div>
                <div>
                  <p className="text-muted-foreground">Item</p>
                  <p className="font-medium">
                    {[CONDITION_LABELS[order.product.condition], order.selectedColor, order.selectedStorage, order.selectedRam].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          <aside className="flex flex-col gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Order status</CardTitle>
              </CardHeader>
              <CardContent>
                <OrderTimeline status={order.status} tracking={order.tracking} />
              </CardContent>
            </Card>
            <Summary order={order} />
          </aside>
        </div>
      )}

      {order.status === "pending" && <p className="text-center text-xs text-muted-foreground">First installment: {formatRupees(first.amount)} · price locked {dateFmt(order.createdAt)}</p>}
    </div>
  );
}

function Summary({ order }: { order: CustomerOrder }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Summary</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex gap-3">
          <div className="relative size-16 shrink-0 overflow-hidden rounded-lg border bg-card">
            {order.product.image && <Image src={order.product.image} alt="" fill sizes="64px" className="object-contain p-1" />}
          </div>
          <div className="text-sm">
            <p className="font-semibold leading-snug">{order.product.name}</p>
            <p className="text-muted-foreground">{order.installmentPlan}-month plan</p>
          </div>
        </div>
        <dl className="grid gap-1.5 border-t pt-3 text-sm tabular-nums">
          <Row label="Cash price" value={formatRupees(order.productPriceAtOrder)} />
          <Row label={`Markup (${order.markupPercentage}%)`} value={formatRupees(order.markupAmount)} />
          <Row label="Service fee" value={formatRupees(order.serviceFee)} />
          <Row label="Total" value={formatRupees(order.totalAmount)} strong />
        </dl>
      </CardContent>
    </Card>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-4", strong && "border-t pt-1.5 font-semibold")}>
      <dt className={strong ? undefined : "text-muted-foreground"}>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function PaymentPanel({ order, onPaid, onCancelled }: { order: CustomerOrder; onPaid: (o: CustomerOrder) => void; onCancelled: (o: CustomerOrder) => void }) {
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState<"pay" | "cancel" | null>(null);
  const amount = order.installments[0]!.amount;
  const payBy = new Date(order.expiresAt).toLocaleString("en-PK", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

  async function paymentDone() {
    setBusy("pay");
    try {
      onPaid(await unwrap<CustomerOrder>(api.post(`/customer/orders/${order.id}/pay`, { reference })));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function cancel() {
    setBusy("cancel");
    try {
      onCancelled(await unwrap<CustomerOrder>(api.post(`/customer/orders/${order.id}/cancel`)));
      toast.success("Order cancelled");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  const bankRows = [
    ["Account title", site.bank.accountTitle],
    ["Bank", site.bank.bankName],
    ["Account number", site.bank.accountNumber],
    ["IBAN", site.bank.iban],
    ["Reference", order.reference],
  ] as const;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="size-5 text-primary" aria-hidden /> Pay your first installment
          </CardTitle>
          <CardDescription className="flex items-center gap-1.5">
            <Clock className="size-4" aria-hidden /> Your price is locked. Pay by {payBy} to confirm the order.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="rounded-xl bg-secondary/70 p-4">
            <p className="text-sm text-muted-foreground">Amount to transfer</p>
            <p className="text-3xl font-bold text-primary tabular-nums">{formatRupees(amount)}</p>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold">Transfer to</p>
            <dl className="divide-y rounded-lg border text-sm">
              {bankRows.map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="flex items-center gap-2 font-medium">
                    {value}
                    <button
                      type="button"
                      aria-label={`Copy ${label}`}
                      onClick={() => {
                        void navigator.clipboard?.writeText(value);
                        toast.success(`${label} copied`);
                      }}
                      className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <Copy className="size-3.5" />
                    </button>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-xs text-muted-foreground">Put the order reference in the transfer description so we can match it.</p>
          </div>

          <Field>
            <FieldLabel htmlFor="ref">Transaction ID (optional)</FieldLabel>
            <Input id="ref" className="h-11" placeholder="From your bank or app receipt" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={100} />
            <FieldDescription>Helps us find your payment faster.</FieldDescription>
          </Field>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button size="lg" className="h-12 flex-1 text-base" onClick={() => void paymentDone()} disabled={busy !== null}>
              {busy === "pay" ? <Spinner /> : <CheckCircle2 aria-hidden />}
              Payment done
            </Button>
            <Button variant="ghost" onClick={() => void cancel()} disabled={busy !== null}>
              {busy === "cancel" && <Spinner />}
              Cancel order
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Only press &ldquo;Payment done&rdquo; after you&apos;ve transferred the money. Our team checks every payment; if no transfer arrives,
            the order is cancelled.
          </p>
        </CardContent>
      </Card>
      <Summary order={order} />
    </div>
  );
}
