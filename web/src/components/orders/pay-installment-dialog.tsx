"use client";

import { useState } from "react";
import { toast } from "sonner";
import { formatRupees, type CustomerOrder, type OrderInstallment } from "@qisttech/shared";
import { BankDetails } from "@/components/orders/bank-details";
import { ReceiptPicker } from "@/components/orders/receipt-picker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage, unwrap } from "@/lib/api";

interface PayInstallmentDialogProps {
  order: CustomerOrder;
  installment: OrderInstallment;
  onSent: (order: CustomerOrder) => void;
}

/** Monthly payment: bank details, then the receipt. An admin confirms it before it counts as paid. */
export function PayInstallmentDialog({ order, installment, onSent }: PayInstallmentDialogProps) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);

  async function send() {
    if (!file) return;
    setBusy(true);
    try {
      const data = new FormData();
      data.append("reference", reference);
      data.append("file", file);
      const updated = await unwrap<CustomerOrder>(api.post(`/customer/orders/${order.id}/installments/${installment.number}/pay`, data));
      setOpen(false);
      setFile(null);
      setReference("");
      toast.success("Receipt sent. We'll tell you when it's confirmed.");
      onSent(updated);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
      <DialogTrigger asChild>
        <Button className="self-start">Pay installment {installment.number}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Pay installment {installment.number} of {order.installmentPlan}
          </DialogTitle>
          <DialogDescription>Transfer the amount, then upload your receipt.</DialogDescription>
        </DialogHeader>
        <div className="rounded-xl bg-secondary/70 p-4">
          <p className="text-sm text-muted-foreground">Amount to transfer</p>
          <p className="text-2xl font-bold text-primary tabular-nums">{formatRupees(installment.amount + installment.lateFee)}</p>
          {installment.lateFee > 0 && <p className="text-xs text-warning">Includes a {formatRupees(installment.lateFee)} late fee</p>}
        </div>
        <BankDetails reference={order.reference} />
        <ReceiptPicker file={file} onChange={setFile} disabled={busy} />
        <Field>
          <FieldLabel htmlFor="installment-ref">Transaction ID (optional)</FieldLabel>
          <Input id="installment-ref" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={100} disabled={busy} />
        </Field>
        <Button size="lg" onClick={() => void send()} disabled={!file || busy}>
          {busy && <Spinner />}
          Send receipt
        </Button>
      </DialogContent>
    </Dialog>
  );
}
