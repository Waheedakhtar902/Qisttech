"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { site } from "@/lib/site";

/** Where to transfer the money, with copy buttons. */
export function BankDetails({ reference }: { reference: string }) {
  const rows = [
    ["Account title", site.bank.accountTitle],
    ["Bank", site.bank.bankName],
    ["Account number", site.bank.accountNumber],
    ["IBAN", site.bank.iban],
    ["Reference", reference],
  ] as const;
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">Transfer to</p>
      <dl className="divide-y rounded-lg border text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4 px-4 py-2.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="flex min-w-0 items-center gap-2 font-medium">
              <span className="min-w-0 break-words">{value}</span>
              <button
                type="button"
                aria-label={`Copy ${label}`}
                onClick={() => {
                  void navigator.clipboard?.writeText(value);
                  toast.success(`${label} copied`);
                }}
                className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Copy className="size-3.5" />
              </button>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">Put the order reference in the transfer description so we can match it.</p>
    </div>
  );
}
