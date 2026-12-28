"use client";

import { useState } from "react";
import { FileImage } from "lucide-react";
import { toast } from "sonner";
import type { PaymentReceipt } from "@qisttech/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage, unwrap } from "@/lib/api";

/** Opens a payment's receipt. The signed link lasts minutes, so it's requested on every click. */
export function ReceiptButton({ paymentId, installmentNumber }: { paymentId: string; installmentNumber: number }) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function show() {
    setBusy(true);
    try {
      setUrl((await unwrap<PaymentReceipt>(api.get(`/admin/payments/${paymentId}/receipt`))).url);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => void show()} disabled={busy}>
        {busy ? <Spinner /> : <FileImage />}
        View receipt
      </Button>
      <Dialog open={url !== null} onOpenChange={(open) => !open && setUrl(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Receipt for installment {installmentNumber}</DialogTitle>
            <DialogDescription>Check the amount, date and reference against the bank account.</DialogDescription>
          </DialogHeader>
          {url && (
            // Signed, short-lived private link: plain <img> so Next's image optimizer never caches a copy.
            // oxlint-disable-next-line nextjs/no-img-element
            <img src={url} alt={`Bank receipt for installment ${installmentNumber}`} className="max-h-[70dvh] w-full rounded-md border bg-muted object-contain" />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
