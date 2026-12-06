"use client";

import { CheckCircle2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { DOCUMENT_MIME_TYPES, MAX_DOCUMENT_BYTES, type AccountMe, type DocumentType } from "@qisttech/shared";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage, unwrap } from "@/lib/api";

interface DocumentUploadProps {
  type: DocumentType;
  label: string;
  hint: string;
  done: boolean;
  disabled: boolean;
  onUploaded: (me: AccountMe) => void;
}

/** One document slot. Selfies open the front camera on phones (FR-09: live selfie). */
export function DocumentUpload({ type, label, hint, done, disabled, onUploaded }: DocumentUploadProps) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    if (!(DOCUMENT_MIME_TYPES as readonly string[]).includes(file.type)) {
      setError("Upload a JPG, PNG or WebP image");
      return;
    }
    if (file.size > MAX_DOCUMENT_BYTES) {
      setError(`Images must be ${MAX_DOCUMENT_BYTES / 1024 / 1024} MB or smaller`);
      return;
    }
    setBusy(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const me = await unwrap<AccountMe>(api.post(`/account/documents/${type}`, data));
      toast.success(`${label} uploaded`);
      onUploaded(me);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm font-medium">
          {done && <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />}
          {label}
          {done && <span className="sr-only">(uploaded)</span>}
        </p>
        <p className="text-xs text-muted-foreground">{hint}</p>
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
        capture={type === "selfie" ? "user" : undefined}
        className="sr-only"
        tabIndex={-1}
        aria-label={label}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <Button type="button" variant={done ? "outline" : "default"} size="sm" disabled={disabled || busy} onClick={() => input.current?.click()}>
        {busy ? <Spinner /> : <Upload />}
        {done ? "Replace" : type === "selfie" ? "Take selfie" : "Upload"}
      </Button>
    </div>
  );
}
