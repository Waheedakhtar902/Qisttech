"use client";

import { ArrowLeft, CheckCircle2, Truck, XCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CONDITION_LABELS, ORDER_STATUS_LABELS, formatRupees, rejectPaymentSchema, type AdminOrder, type OrderStatus } from "@qisttech/shared";
import { OrderStatusBadge, OrderTimeline } from "@/components/orders/order-status";
import { ReceiptButton } from "@/components/orders/receipt-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, unwrap } from "@/lib/api";
import { cn } from "@/lib/utils";

const dateFmt = (iso: string) => new Date(iso).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });

/** Next moves an admin can make from each status (mirrors the API's rules). */
const NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  confirmed: ["ready_for_pickup", "in_transit"],
  preparing: ["ready_for_pickup", "in_transit"],
  ready_for_pickup: ["in_transit"],
  in_transit: ["delivered"],
};
const CAN_CANCEL: OrderStatus[] = ["pending", "confirmed", "preparing", "ready_for_pickup"];

export function AdminOrderView() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    unwrap<AdminOrder>(api.get(`/admin/orders/${id}`))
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

  async function act(key: string, request: Promise<{ data: { data: AdminOrder } }>, success: string) {
    setBusy(key);
    try {
      setOrder(await unwrap<AdminOrder>(request));
      toast.success(success);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  const pendingPayments = order.payments.filter((p) => p.status === "pending");

  return (
    <div className="flex flex-col gap-6">
      <Button variant="ghost" size="sm" className="self-start" asChild>
        <Link href="/admin/orders">
          <ArrowLeft /> Orders
        </Link>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">
            Order {order.reference} · placed {dateFmt(order.createdAt)}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">{order.product.name}</h1>
          <OrderStatusBadge status={order.status} />
        </div>
        <div className="flex flex-wrap gap-2">
          {CAN_CANCEL.includes(order.status) && (
            <ReasonDialog
              trigger={
                <Button variant="outline">
                  <XCircle /> Cancel order
                </Button>
              }
              title="Cancel this order?"
              description="The customer is told by SMS and email."
              label="Reason"
              confirm="Cancel order"
              onConfirm={(reason) => act("cancel", api.put(`/admin/orders/${id}/status`, { status: "cancelled", notes: reason }), "Order cancelled")}
            />
          )}
          {(NEXT[order.status] ?? []).map((next) => (
            <Button key={next} onClick={() => void act(next, api.put(`/admin/orders/${id}/status`, { status: next }), `Marked ${ORDER_STATUS_LABELS[next].toLowerCase()}`)} disabled={busy !== null}>
              {busy === next ? <Spinner /> : next === "delivered" ? <CheckCircle2 /> : <Truck />}
              Mark {ORDER_STATUS_LABELS[next].toLowerCase()}
            </Button>
          ))}
        </div>
      </div>

      {pendingPayments.map((payment) => (
        <Alert key={payment.id} className="border-warning/30 bg-warning-muted">
          <AlertTitle className="text-warning">Check the payment for installment {payment.installmentNumber}</AlertTitle>
          <AlertDescription className="flex flex-col gap-3">
            <span>
              The customer marked installment {payment.installmentNumber} ({formatRupees(payment.amount)}) as paid on{" "}
              {dateFmt(payment.createdAt)}
              {payment.reference ? `, transaction ID ${payment.reference}` : ", with no transaction ID"}
              {payment.hasReceipt ? "" : " and no receipt"}. Look for the
              transfer (reference {order.reference}) in the bank account.
            </span>
            <span className="flex flex-wrap gap-2">
              {payment.hasReceipt && <ReceiptButton paymentId={payment.id} installmentNumber={payment.installmentNumber} />}
              <Button size="sm" onClick={() => void act(`confirm-${payment.id}`, api.put(`/admin/payments/${payment.id}/confirm`), "Payment confirmed")} disabled={busy !== null}>
                {busy === `confirm-${payment.id}` ? <Spinner /> : <CheckCircle2 />}
                Payment received
              </Button>
              <ReasonDialog
                trigger={
                  <Button size="sm" variant="outline">
                    Not received
                  </Button>
                }
                title="Payment not received?"
                description={
                  payment.installmentNumber === 1
                    ? "This cancels the order (it was confirmed on the customer's word) and tells them why."
                    : "The installment stays unpaid. The customer is told why and can upload a new receipt."
                }
                label="What's wrong"
                confirm="Mark not received"
                validate={(r) => rejectPaymentSchema.safeParse({ reason: r }).error?.issues[0]?.message}
                onConfirm={(reason) => act("reject-pay", api.put(`/admin/payments/${payment.id}/reject`, { reason }), "Payment marked not received")}
              />
            </span>
          </AlertDescription>
        </Alert>
      ))}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="flex flex-col gap-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Customer</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-2 text-sm">
                  <Row label="Name" value={order.customer.fullName} />
                  <Row label="Type" value={order.customer.type === "student" ? "Student" : "General"} />
                  <Row label="Phone" value={order.customer.phone} />
                  <Row label="Email" value={order.customer.email} />
                </dl>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Delivery</CardTitle>
              </CardHeader>
              <CardContent className="text-sm">
                <p className="font-medium">{order.deliveryAddress}</p>
                {order.deliveryNotes && <p className="mt-1 text-muted-foreground">Notes: {order.deliveryNotes}</p>}
                <p className="mt-3 text-muted-foreground">Shop: {order.partner.businessName}</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Item and price (locked)</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 sm:flex-row">
              <div className="relative size-24 shrink-0 overflow-hidden rounded-lg border bg-card">
                {order.product.image && <Image src={order.product.image} alt="" fill sizes="96px" className="object-contain p-1" />}
              </div>
              <dl className="grid flex-1 gap-1.5 text-sm tabular-nums">
                <Row label="Item" value={[CONDITION_LABELS[order.product.condition], order.selectedColor, order.selectedStorage, order.selectedRam].filter(Boolean).join(" · ")} />
                <Row label="Cash price" value={formatRupees(order.productPriceAtOrder)} />
                <Row label={`Markup (${order.markupPercentage}%)`} value={formatRupees(order.markupAmount)} />
                <Row label="Service fee" value={formatRupees(order.serviceFee)} />
                <Row label={`Total · ${order.installmentPlan} months`} value={formatRupees(order.totalAmount)} strong />
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Installments and payments</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Due</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Installment</TableHead>
                    <TableHead>Payment</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="tabular-nums">
                  {order.installments.map((i) => {
                    const pay = order.payments.findLast((p) => p.installmentNumber === i.number);
                    return (
                      <TableRow key={i.id}>
                        <TableCell>{i.number}</TableCell>
                        <TableCell>{dateFmt(i.dueDate)}</TableCell>
                        <TableCell className="text-right">{formatRupees(i.amount + i.lateFee)}</TableCell>
                        <TableCell className="capitalize">{i.status}</TableCell>
                        <TableCell>
                          {pay ? (
                            <span className={cn(pay.status === "confirmed" && "text-success", pay.status === "pending" && "text-warning", pay.status === "rejected" && "text-destructive")}>
                              {pay.status === "pending" ? "To check" : pay.status === "confirmed" ? "Received" : "Not received"}
                              {pay.hasReceipt && pay.status !== "pending" && (
                                <span className="ml-2">
                                  <ReceiptButton paymentId={pay.id} installmentNumber={i.number} />
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Status history</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <OrderTimeline status={order.status} tracking={order.tracking} />
            <ol className="flex flex-col gap-2 border-t pt-4 text-xs text-muted-foreground">
              {order.tracking.map((t, i) => (
                <li key={i}>
                  <span className="font-medium text-foreground">{ORDER_STATUS_LABELS[t.status]}</span> by {t.by} ·{" "}
                  {new Date(t.at).toLocaleString("en-PK", { dateStyle: "short", timeStyle: "short" })}
                  {t.notes && ` · ${t.notes}`}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-4", strong && "border-t pt-1.5 font-semibold")}>
      <dt className={strong ? undefined : "text-muted-foreground"}>{label}</dt>
      <dd className="text-right break-words">{value}</dd>
    </div>
  );
}

function ReasonDialog({
  trigger,
  title,
  description,
  label,
  confirm,
  validate,
  onConfirm,
}: {
  trigger: React.ReactNode;
  title: string;
  description: string;
  label: string;
  confirm: string;
  validate?: (reason: string) => string | undefined;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="reason">{label}</FieldLabel>
          <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={!!error} />
          <FieldError>{error}</FieldError>
        </Field>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Back</Button>
          </DialogClose>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              const problem = validate?.(reason) ?? (reason.trim().length < 3 ? "Enter a reason" : undefined);
              if (problem) return setError(problem);
              setBusy(true);
              await onConfirm(reason.trim());
              setBusy(false);
              setOpen(false);
            }}
          >
            {busy && <Spinner />}
            {confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
