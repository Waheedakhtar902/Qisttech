"use client";

import { FileCheck2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { DOCUMENT_MIME_TYPES, MAX_DOCUMENT_BYTES } from "@qisttech/shared";
import { Button } from "@/components/ui/button";

interface ReceiptPickerProps {
  file: File | null;
  onChange: (file: File | null) => void;
  optional?: boolean;
  disabled?: boolean;
}

/** Chooses a receipt photo or screenshot. It's sent together with the payment, not on its own. */
export function ReceiptPicker({ file, onChange, optional, disabled }: ReceiptPickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  function pick(next: File) {
    if (!(DOCUMENT_MIME_TYPES as readonly string[]).includes(next.type)) {
      setError("Upload a JPG, PNG or WebP image");
    } else if (next.size > MAX_DOCUMENT_BYTES) {
      setError(`Images must be ${MAX_DOCUMENT_BYTES / 1024 / 1024} MB or smaller`);
    } else {
      setError(null);
      onChange(next);
    }
  }

  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm font-medium">
          {file && <FileCheck2 className="size-4 shrink-0 text-success" aria-hidden />}
          Payment receipt{optional && " (optional)"}
        </p>
        <p className="truncate text-xs text-muted-foreground">{file ? file.name : "Photo or screenshot from your bank app"}</p>
        {error && (
          <p role="alert" className="mt-1 text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={DOCUMENT_MIME_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-label="Payment receipt"
        onChange={(e) => {
          const next = e.target.files?.[0];
          if (next) pick(next);
          e.target.value = "";
        }}
      />
      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => input.current?.click()}>
        <Upload />
        {file ? "Replace" : "Choose"}
      </Button>
    </div>
  );
}
