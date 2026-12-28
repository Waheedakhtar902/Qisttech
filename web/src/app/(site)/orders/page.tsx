"use client";

import { ShoppingBag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatRupees, type CustomerOrder } from "@qisttech/shared";
import { OrderStatusBadge } from "@/components/orders/order-status";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api, errorMessage, unwrap } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";

export default function OrdersPage() {
  const router = useRouter();
  const { status, session } = useAuth();
  const [orders, setOrders] = useState<CustomerOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const verified = session?.user.verified ?? false;

  useEffect(() => {
    if (status === "anonymous") router.replace("/login?next=/orders");
    if (status !== "authenticated" || !verified) return;
    let cancelled = false;
    unwrap<CustomerOrder[]>(api.get("/customer/orders"))
      .then((o) => !cancelled && setOrders(o))
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [status, verified, router]);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">My orders</h1>
        {verified && (
          <Button variant="ghost" size="sm" asChild>
            <Link href="/payments">Payment history</Link>
          </Button>
        )}
      </div>

      {status === "authenticated" && !verified && (
        <Alert>
          <AlertDescription>
            Your orders appear here once your account is verified.{" "}
            <Link href="/account" className="font-medium text-primary underline underline-offset-4">
              Finish verification
            </Link>
          </AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {verified && !orders && !error && <Skeleton className="h-40 rounded-2xl" />}
      {orders?.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card p-12 text-center">
          <ShoppingBag className="size-8 text-muted-foreground" aria-hidden />
          <p className="font-medium">No orders yet</p>
          <Button asChild>
            <Link href="/products">Browse products</Link>
          </Button>
        </div>
      )}
      {orders && orders.length > 0 && (
        <ul className="flex flex-col gap-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link
                href={`/orders/${o.id}`}
                className="flex items-center gap-4 rounded-2xl border bg-card p-4 transition-shadow hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <div className="relative size-16 shrink-0 overflow-hidden rounded-lg border bg-card">
                  {o.product.image && <Image src={o.product.image} alt="" fill sizes="64px" className="object-contain p-1" />}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate font-semibold">{o.product.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {o.reference} · {formatRupees(o.monthlyAmount)}/month × {o.installmentPlan}
                  </span>
                </div>
                <OrderStatusBadge status={o.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
