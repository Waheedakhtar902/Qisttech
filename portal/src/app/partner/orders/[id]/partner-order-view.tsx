"use client";

import { ArrowLeft, PackageCheck, Wrench } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CONDITION_LABELS, ORDER_STATUS_LABELS, type OrderStatus, type PartnerOrder } from "@qisttech/shared";
import { OrderStatusBadge, OrderTimeline } from "@/components/orders/order-status";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage, unwrap } from "@/lib/api";

const NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  confirmed: ["preparing", "ready_for_pickup"],
  preparing: ["ready_for_pickup"],
};

export function PartnerOrderView() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<PartnerOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<OrderStatus | null>(null);

  useEffect(() => {
    unwrap<PartnerOrder>(api.get(`/partner/orders/${id}`))
      .then(setOrder)
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }
  if (!order) return <Skeleton className="h-96" />;

  async function move(status: OrderStatus) {
    setBusy(status);
    try {
      setOrder(await unwrap<PartnerOrder>(api.put(`/partner/orders/${id}/status`, { status })));
      toast.success(`Marked ${ORDER_STATUS_LABELS[status].toLowerCase()}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  const options = [
    ["Condition", CONDITION_LABELS[order.product.condition]],
    ["Color", order.selectedColor],
    ["Storage", order.selectedStorage],
    ["RAM", order.selectedRam],
    ["Plan", `${order.installmentPlan} months`],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <div className="flex flex-col gap-6">
      <Button variant="ghost" size="sm" className="self-start" asChild>
        <Link href="/partner/orders">
          <ArrowLeft /> Orders
        </Link>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">Order {order.reference}</p>
          <h1 className="text-2xl font-semibold tracking-tight">{order.product.name}</h1>
          <OrderStatusBadge status={order.status} />
        </div>
        <div className="flex flex-wrap gap-2">
          {(NEXT[order.status] ?? []).map((s) => (
            <Button key={s} variant={s === "preparing" ? "outline" : "default"} onClick={() => void move(s)} disabled={busy !== null}>
              {busy === s ? <Spinner /> : s === "preparing" ? <Wrench /> : <PackageCheck />}
              Mark {ORDER_STATUS_LABELS[s].toLowerCase()}
            </Button>
          ))}
        </div>
      </div>

      {order.sourceBy && (order.status === "confirmed" || order.status === "preparing") && (
        <Alert className="border-warning/30 bg-warning-muted">
          <AlertDescription className="text-warning">
            Please have it ready by{" "}
            <strong>{new Date(order.sourceBy).toLocaleString("en-PK", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</strong>.
            QistTech&apos;s rider collects it and delivers to the customer.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <Card>
          <CardHeader>
            <CardTitle>What to prepare</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 sm:flex-row">
            <div className="relative size-28 shrink-0 overflow-hidden rounded-lg border bg-card">
              {order.product.image && <Image src={order.product.image} alt="" fill sizes="112px" className="object-contain p-1" />}
            </div>
            <dl className="grid flex-1 gap-2 text-sm">
              {options.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Status</CardTitle>
          </CardHeader>
          <CardContent>
            <OrderTimeline status={order.status} tracking={order.tracking} />
          </CardContent>
        </Card>
      </div>
      <p className="text-xs text-muted-foreground">Customer details stay with QistTech for privacy; our team handles delivery.</p>
    </div>
  );
}
