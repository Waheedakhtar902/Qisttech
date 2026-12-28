"use client";

import { ArrowRight, BadgeCheck, CalendarClock, CircleDollarSign, Package, ShoppingBag, Store, Truck, Users, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatRupees, type AdminSummary } from "@qisttech/shared";
import { OrderStatusBadge } from "@/components/orders/order-status";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, errorMessage, unwrap } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";

export default function AdminDashboard() {
  const { session } = useAuth();
  const [s, setS] = useState<AdminSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    unwrap<AdminSummary>(api.get("/admin/summary"))
      .then(setS)
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const firstName = session?.user.fullName.split(" ")[0] ?? "";

  const stats: { label: string; value: string | number | undefined; icon: LucideIcon; hint: string }[] = [
    { label: "Order value", value: s ? formatRupees(s.orderValue) : undefined, icon: CircleDollarSign, hint: "Confirmed orders, locked totals" },
    { label: "Orders delivered", value: s?.ordersDelivered, icon: Truck, hint: `${s?.ordersInTransit ?? 0} on the way now` },
    { label: "Verified customers", value: s?.verifiedCustomers, icon: Users, hint: "Can place orders" },
    { label: "Live products", value: s?.liveProducts, icon: Package, hint: `From ${s?.activePartners ?? 0} active partner shop${s?.activePartners === 1 ? "" : "s"}` },
  ];

  const todo: { label: string; count: number | undefined; href: string; icon: LucideIcon; action: string }[] = [
    { label: "Payments to check", count: s?.paymentsToReview, href: "/admin/orders?view=payments", icon: Wallet, action: "Check the bank, then confirm" },
    { label: "Overdue installments", count: s?.installmentsOverdue, href: "/admin/installments", icon: CalendarClock, action: "See who to call" },
    { label: "New orders", count: s?.ordersNew, href: "/admin/orders?view=confirmed", icon: ShoppingBag, action: "Partner is preparing these" },
    { label: "Ready for pickup", count: s?.ordersReadyForPickup, href: "/admin/orders?view=ready_for_pickup", icon: Store, action: "Send the rider" },
    { label: "Customers to verify", count: s?.verificationsPending, href: "/admin/verification", icon: BadgeCheck, action: "Target: within 24 hours" },
    { label: "Products to review", count: s?.productsPending, href: "/admin/products", icon: Package, action: "Check photos and price" },
  ];
  const waiting = todo.reduce((n, t) => n + (t.count ?? 0), 0);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Welcome back{firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="text-muted-foreground">
            {s ? (waiting ? `${waiting} thing${waiting === 1 ? "" : "s"} need${waiting === 1 ? "s" : ""} your attention.` : "All caught up. Nothing is waiting.") : "Loading today's overview…"}
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/admin/orders">
            All orders <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <section aria-label="Key numbers" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, hint }) => (
          <Card key={label}>
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div className="flex flex-col gap-1">
                <CardDescription>{label}</CardDescription>
                <CardTitle className="text-2xl tabular-nums">{value ?? <Skeleton className="h-8 w-20" />}</CardTitle>
                <span className="text-xs text-muted-foreground">{hint}</span>
              </div>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                <Icon className="size-5" aria-hidden />
              </span>
            </CardHeader>
          </Card>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Needs your attention</CardTitle>
            <CardDescription>Work queues, most urgent first.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2">
              {todo.map(({ label, count, href, icon: Icon, action }) => (
                <li key={label}>
                  <Link
                    href={href}
                    className="flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm font-medium">{label}</span>
                      <span className="truncate text-xs text-muted-foreground">{action}</span>
                    </span>
                    {count === undefined ? (
                      <Skeleton className="h-6 w-8" />
                    ) : (
                      <span
                        className={
                          count
                            ? "rounded-full bg-primary px-2.5 py-0.5 text-sm font-semibold text-primary-foreground tabular-nums"
                            : "rounded-full bg-muted px-2.5 py-0.5 text-sm text-muted-foreground tabular-nums"
                        }
                      >
                        {count}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Recent orders</CardTitle>
              <CardDescription>The latest five.</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/orders">
                View all <ArrowRight aria-hidden />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {!s ? (
              <Skeleton className="h-48" />
            ) : s.recentOrders.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">No orders yet. They appear here as customers check out.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {s.recentOrders.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell>
                        <Link href={`/admin/orders/${o.id}`} className="font-medium underline-offset-4 hover:underline">
                          {o.reference}
                        </Link>
                        <div className="max-w-44 truncate text-xs text-muted-foreground">{o.productName}</div>
                      </TableCell>
                      <TableCell className="text-sm">{o.customerName}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatRupees(o.totalAmount)}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          <OrderStatusBadge status={o.status} />
                          {o.paymentToReview && (
                            <span className="rounded-full bg-warning-muted px-2 py-0.5 text-xs font-semibold text-warning">Check payment</span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
