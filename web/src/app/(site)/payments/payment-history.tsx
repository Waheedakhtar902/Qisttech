"use client";

import { ArrowRight, CheckCircle2, Clock, Wallet, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatRupees, nextInstallmentToPay, type CustomerOrder, type OrderPayment, type PaymentStatus } from "@qisttech/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api, errorMessage, unwrap } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";
import { cn } from "@/lib/utils";

const dateFmt = (iso: string) => new Date(iso).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });

const statusView: Record<PaymentStatus, { label: string; tone: string; icon: typeof Clock }> = {
  confirmed: { label: "Received", tone: "bg-success-muted text-success", icon: CheckCircle2 },
  pending: { label: "Being checked", tone: "bg-warning-muted text-warning", icon: Clock },
  rejected: { label: "Not received", tone: "bg-destructive/10 text-destructive", icon: XCircle },
};

/** What to pay next: the first installment of an unpaid order, or the next monthly one. */
function nextPayment(orders: CustomerOrder[]) {
  for (const order of orders) {
    const installment = order.status === "pending" ? order.installments[0] : nextInstallmentToPay(order);
    if (installment) {
      return {
        order,
        installment,
        amount: installment.amount + installment.lateFee,
        // A new order must be paid within its 48-hour window, not by the installment's own date.
        due: order.status === "pending" ? order.expiresAt : installment.dueDate,
        late: installment.status === "late" || installment.status === "defaulted",
      };
    }
  }
  return null;
}

const sum = (payments: OrderPayment[], status: PaymentStatus) =>
  payments.filter((p) => p.status === status).reduce((total, p) => total + p.amount, 0);

export function PaymentHistory() {
  const router = useRouter();
  const { status, session } = useAuth();
  const [orders, setOrders] = useState<CustomerOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const verified = session?.user.verified ?? false;

  useEffect(() => {
    if (status === "anonymous") router.replace("/login?next=/payments");
    if (status !== "authenticated" || !verified) return;
    let cancelled = false;
    unwrap<CustomerOrder[]>(api.get("/customer/orders"))
      .then((o) => !cancelled && setOrders(o))
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [status, verified, router]);

  if (status === "authenticated" && !verified) {
    return (
      <Alert>
        <AlertDescription>
          Your payments appear here once your account is verified.{" "}
          <Link href="/account" className="font-medium text-primary underline underline-offset-4">
            Finish verification
          </Link>
        </AlertDescription>
      </Alert>
    );
  }
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }
  if (!orders) return <Skeleton className="h-64 rounded-2xl" />;

  const rows = orders
    .flatMap((order) => order.payments.map((payment) => ({ order, payment })))
    .toSorted((a, b) => b.payment.createdAt.localeCompare(a.payment.createdAt));
  const payments = rows.map((r) => r.payment);
  const checking = sum(payments, "pending");
  const next = nextPayment(orders);

  return (
    <>
      {next && (
        <section
          aria-label="Next payment"
          className={cn("flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5", next.late ? "border-warning/30 bg-warning-muted" : "bg-secondary/70")}
        >
          <div>
            <p className={cn("text-sm", next.late ? "font-semibold text-warning" : "text-muted-foreground")}>
              {next.late ? "Late payment, was due" : "Next payment, due"} {dateFmt(next.due)}
            </p>
            <p className="text-3xl font-bold text-primary tabular-nums">{formatRupees(next.amount)}</p>
            <p className="text-sm text-muted-foreground">
              Installment {next.installment.number} of {next.order.installmentPlan} · {next.order.product.name}
              {next.installment.lateFee > 0 && ` · includes ${formatRupees(next.installment.lateFee)} late fee`}
            </p>
          </div>
          <Button size="lg" asChild>
            <Link href={`/orders/${next.order.id}`}>
              Pay now <ArrowRight aria-hidden />
            </Link>
          </Button>
        </section>
      )}

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card p-12 text-center">
          <Wallet className="size-8 text-muted-foreground" aria-hidden />
          <p className="font-medium">No payments yet</p>
          <p className="text-sm text-muted-foreground">Payments you make for an order are listed here.</p>
        </div>
      ) : (
        <section aria-labelledby="history" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="history" className="text-lg font-semibold">
              History
            </h2>
            <p className="text-sm text-muted-foreground tabular-nums">
              {formatRupees(sum(payments, "confirmed"))} received
              {checking > 0 && ` · ${formatRupees(checking)} being checked`}
            </p>
          </div>
          <ul className="divide-y rounded-2xl border bg-card">
            {rows.map(({ order, payment }) => (
              <PaymentRow key={payment.id} order={order} payment={payment} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function PaymentRow({ order, payment }: { order: CustomerOrder; payment: OrderPayment }) {
  const { label, tone, icon: Icon } = statusView[payment.status];
  return (
    <li className="flex items-start justify-between gap-4 p-4">
      <div className="min-w-0 text-sm">
        <p className="font-semibold">
          Installment {payment.installmentNumber} of {order.installmentPlan}
        </p>
        <p className="text-muted-foreground">
          <Link href={`/orders/${order.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
            {order.reference}
          </Link>{" "}
          · {order.product.name}
        </p>
        <p className="break-words text-muted-foreground">
          Sent {dateFmt(payment.createdAt)}
          {payment.reference && ` · Transaction ID ${payment.reference}`}
        </p>
        {payment.status === "rejected" && payment.rejectionReason && <p className="mt-1 text-destructive">{payment.rejectionReason}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="font-semibold tabular-nums">{formatRupees(payment.amount)}</span>
        <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", tone)}>
          <Icon className="size-3.5" aria-hidden /> {label}
        </span>
      </div>
    </li>
  );
}
