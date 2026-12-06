"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { PartnerOrder } from "@qisttech/shared";
import { OrderStatusBadge } from "@/components/orders/order-status";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { api, errorMessage, unwrap } from "@/lib/api";

const when = (iso: string) => new Date(iso).toLocaleString("en-PK", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function PartnerOrdersPage() {
  const [orders, setOrders] = useState<PartnerOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    unwrap<PartnerOrder[]>(api.get("/partner/orders"))
      .then(setOrders)
      .catch((err) => setError(errorMessage(err)));
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Orders</h1>
        <p className="text-sm text-muted-foreground">Prepare each order within 48 hours of confirmation, then mark it ready for pickup.</p>
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {!orders && !error && <Skeleton className="h-48" />}
      {orders?.length === 0 && <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">No orders yet.</p>}
      {orders && orders.length > 0 && (
        <ul className="flex flex-col gap-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/partner/orders/${o.id}`} className="flex items-center gap-4 rounded-xl border bg-card p-4 hover:bg-accent/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                <div className="relative size-14 shrink-0 overflow-hidden rounded-md border bg-card">
                  {o.product.image && <Image src={o.product.image} alt="" fill sizes="56px" className="object-contain p-1" />}
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{o.product.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {o.reference} · {[o.selectedColor, o.selectedStorage, o.selectedRam].filter(Boolean).join(" · ") || "Standard"}
                  </span>
                  {o.sourceBy && (o.status === "confirmed" || o.status === "preparing") && (
                    <span className="text-xs font-medium text-warning">Ready by {when(o.sourceBy)}</span>
                  )}
                </div>
                <OrderStatusBadge status={o.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
