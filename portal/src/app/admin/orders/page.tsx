"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { formatRupees, type AdminOrderListItem, type OrderStatus } from "@qisttech/shared";
import { OrderStatusBadge } from "@/components/orders/order-status";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorMessage, unwrap } from "@/lib/api";

type Tab = "all" | "review" | OrderStatus;
const tabs: { value: Tab; label: string; params: Record<string, string> }[] = [
  { value: "all", label: "All", params: {} },
  { value: "review", label: "Payment to check", params: { paymentReview: "true" } },
  { value: "confirmed", label: "New", params: { status: "confirmed" } },
  { value: "ready_for_pickup", label: "Ready for pickup", params: { status: "ready_for_pickup" } },
  { value: "in_transit", label: "On the way", params: { status: "in_transit" } },
  { value: "delivered", label: "Delivered", params: { status: "delivered" } },
  { value: "completed", label: "Completed", params: { status: "completed" } },
  { value: "cancelled", label: "Cancelled", params: { status: "cancelled" } },
];

// The tab is in the URL (?view=payments from the sidebar), so the list reads search params inside Suspense.
export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <AdminOrders />
    </Suspense>
  );
}

function AdminOrders() {
  const router = useRouter();
  const view = useSearchParams().get("view");
  const tab: Tab = view === "payments" ? "review" : ((tabs.find((t) => t.value === view)?.value ?? "all") as Tab);
  const [orders, setOrders] = useState<AdminOrderListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    unwrap<AdminOrderListItem[]>(api.get("/admin/orders", { params: tabs.find((t) => t.value === tab)!.params }))
      .then((o) => !cancelled && setOrders(o))
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [tab]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Orders</h1>
        <p className="text-sm text-muted-foreground">Check payments, then move orders on: ready for pickup → on the way → delivered.</p>
      </div>

      <Tabs
        value={tab}
        onValueChange={(v) => {
          setOrders(null);
          setError(null);
          router.replace(v === "all" ? "/admin/orders" : `/admin/orders?view=${v === "review" ? "payments" : v}`);
        }}
      >
        <TabsList className="flex-wrap">
          {tabs.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {!orders && !error && <Skeleton className="h-64" />}
      {orders?.length === 0 && <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">No orders here.</p>}
      {orders && orders.length > 0 && (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden md:table-cell">Shop</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden sm:table-cell">Placed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>
                    <Link href={`/admin/orders/${o.id}`} className="font-medium underline-offset-4 hover:underline">
                      {o.reference}
                    </Link>
                    <div className="max-w-56 truncate text-xs text-muted-foreground">{o.productName}</div>
                  </TableCell>
                  <TableCell>{o.customerName}</TableCell>
                  <TableCell className="hidden md:table-cell">{o.partnerName}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatRupees(o.totalAmount)}
                    <div className="text-xs text-muted-foreground">{o.installmentPlan} months</div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <OrderStatusBadge status={o.status} />
                      {o.paymentToReview && (
                        <span className="inline-flex rounded-full bg-warning-muted px-2.5 py-0.5 text-xs font-semibold text-warning">Check payment</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">
                    {new Date(o.createdAt).toLocaleDateString("en-PK", { day: "numeric", month: "short" })}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
