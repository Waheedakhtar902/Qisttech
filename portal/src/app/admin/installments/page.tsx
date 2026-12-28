"use client";

import { CalendarClock, CircleDollarSign, Search, TriangleAlert, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ADMIN_INSTALLMENT_VIEWS, formatRupees, type AdminInstallment, type AdminInstallmentView, type AdminInstallments } from "@qisttech/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorMessage, unwrap } from "@/lib/api";
import { cn } from "@/lib/utils";

const labels: Record<AdminInstallmentView, string> = {
  overdue: "Overdue",
  upcoming: "Upcoming",
  review: "To check",
  received: "Received",
  all: "All",
};

const empty: Record<AdminInstallmentView, string> = {
  overdue: "Nobody is late. Nothing to chase.",
  upcoming: "No upcoming installments.",
  review: "No payments waiting to be checked.",
  received: "No payments received yet.",
  all: "No installments yet.",
};

const dateFmt = (iso: string) => new Date(iso).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// The tab and search are in the URL, so they're read inside Suspense and survive a reload or the back button.
export default function InstallmentsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <Installments />
    </Suspense>
  );
}

function Installments() {
  const router = useRouter();
  const params = useSearchParams();
  const view = ADMIN_INSTALLMENT_VIEWS.find((v) => v === params.get("view")) ?? "overdue";
  const q = params.get("q") ?? "";
  const [data, setData] = useState<AdminInstallments | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    unwrap<AdminInstallments>(api.get("/admin/installments", { params: { view, q } }))
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [view, q]);

  function go(next: { view?: AdminInstallmentView; q?: string }) {
    const target = { view, q, ...next };
    if (target.view === view && target.q === q) return;
    setLoading(true);
    setError(null);
    const search = new URLSearchParams({ view: target.view, ...(target.q ? { q: target.q } : {}) });
    router.replace(`/admin/installments?${search}`);
  }

  const t = data?.totals;
  const cards: { label: string; amount?: number; hint: string; icon: LucideIcon; alert?: boolean }[] = [
    {
      label: "Overdue",
      amount: t?.overdue.amount,
      hint: t ? `${plural(t.overdue.count, "installment")}${t.defaulted ? `, ${t.defaulted} defaulted` : ""}` : "",
      icon: TriangleAlert,
      alert: !!t?.overdue.count,
    },
    { label: "To check", amount: t?.review.amount, hint: t ? plural(t.review.count, "payment") : "", icon: Wallet },
    { label: "Still to come", amount: t?.upcoming.amount, hint: t ? plural(t.upcoming.count, "installment") : "", icon: CalendarClock },
    { label: "Received", amount: t?.received.amount, hint: t ? plural(t.received.count, "confirmed payment") : "", icon: CircleDollarSign },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Installments</h1>
        <p className="text-sm text-muted-foreground">Who owes what, who is late, and what has been received. Open an order to check a receipt.</p>
      </div>

      <section aria-label="Totals" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, amount, hint, icon: Icon, alert }) => (
          <Card key={label}>
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div className="flex flex-col gap-1">
                <CardDescription>{label}</CardDescription>
                <CardTitle className="text-2xl tabular-nums">{amount === undefined ? <Skeleton className="h-8 w-24" /> : formatRupees(amount)}</CardTitle>
                <span className="text-xs text-muted-foreground">{hint}</span>
              </div>
              <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", alert ? "bg-warning-muted text-warning" : "bg-secondary text-primary")}>
                <Icon className="size-5" aria-hidden />
              </span>
            </CardHeader>
          </Card>
        ))}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-full overflow-x-auto">
          <Tabs value={view} onValueChange={(v) => go({ view: v as AdminInstallmentView })}>
            <TabsList>
              {ADMIN_INSTALLMENT_VIEWS.map((v) => (
                <TabsTrigger key={v} value={v}>
                  {labels[v]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
        <form
          key={q}
          role="search"
          className="flex w-full gap-2 sm:w-auto"
          onSubmit={(e) => {
            e.preventDefault();
            go({ q: String(new FormData(e.currentTarget).get("q") ?? "").trim() });
          }}
        >
          <Input name="q" type="search" defaultValue={q} maxLength={100} placeholder="Name, phone or QT- number" aria-label="Search installments" className="sm:w-64" />
          <Button type="submit" variant="outline">
            <Search aria-hidden /> Search
          </Button>
        </form>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : loading || !data ? (
        <Skeleton className="h-64" />
      ) : data.installments.length === 0 ? (
        <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">{q ? `Nothing matches “${q}” here.` : empty[view]}</p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.installments.map((i) => (
                  <InstallmentRow key={i.id} i={i} />
                ))}
              </TableBody>
            </Table>
          </div>
          {data.count > data.installments.length && (
            <p className="text-sm text-muted-foreground">
              Showing the first {data.installments.length} of {data.count}. Search to narrow it down.
            </p>
          )}
        </>
      )}
    </div>
  );
}

function InstallmentRow({ i }: { i: AdminInstallment }) {
  return (
    <TableRow className="align-top">
      <TableCell>
        <Link href={`/admin/orders/${i.orderId}`} className="font-medium underline-offset-4 hover:underline">
          {i.reference}
        </Link>
        <div className="text-xs text-muted-foreground">
          Installment {i.number} of {i.installmentPlan}
        </div>
        <div className="max-w-48 truncate text-xs text-muted-foreground">{i.productName}</div>
      </TableCell>
      <TableCell>
        {i.customer.fullName}
        <div className="text-xs">
          <PhoneLink phone={i.customer.phone} />
        </div>
        {i.guarantor && (
          <div className="mt-1 text-xs text-muted-foreground">
            Guarantor: {i.guarantor.fullName}, <PhoneLink phone={i.guarantor.phone} />
          </div>
        )}
      </TableCell>
      <TableCell className="tabular-nums">
        {dateFmt(i.dueDate)}
        {i.daysLate > 0 && <div className="text-xs font-medium text-warning">{plural(i.daysLate, "day")} late</div>}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {formatRupees(i.amount + i.lateFee)}
        {i.lateFee > 0 && <div className="text-xs text-muted-foreground">incl. {formatRupees(i.lateFee)} fee</div>}
      </TableCell>
      <TableCell>
        <StatusBadge i={i} />
        {i.status !== "paid" && i.guarantorContactedAt && <div className="mt-1 text-xs text-muted-foreground">Guarantor texted {dateFmt(i.guarantorContactedAt)}</div>}
        {i.status !== "paid" && i.legalNoticeFlaggedAt && <div className="mt-1 text-xs font-medium text-destructive">Legal notice flagged</div>}
      </TableCell>
    </TableRow>
  );
}

function PhoneLink({ phone }: { phone: string }) {
  return (
    <a href={`tel:${phone}`} className="text-primary underline-offset-4 hover:underline">
      {phone}
    </a>
  );
}

function StatusBadge({ i }: { i: AdminInstallment }) {
  const [label, tone] = i.inReview
    ? ["Payment to check", "bg-warning-muted text-warning"]
    : i.status === "paid"
      ? ["Paid", "bg-success-muted text-success"]
      : i.status === "defaulted"
        ? ["Defaulted", "bg-destructive/10 text-destructive"]
        : i.daysLate > 0
          ? ["Late", "bg-warning-muted text-warning"]
          : ["Not due yet", "bg-secondary text-secondary-foreground"];
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", tone)}>{label}</span>;
}
