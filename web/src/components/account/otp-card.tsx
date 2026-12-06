"use client";

import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { OtpChannel } from "@qisttech/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage } from "@/lib/api";

interface OtpCardProps {
  channel: OtpChannel;
  title: string;
  target: string;
  verified: boolean;
  disabled: boolean;
  onVerified: () => void;
}

/** Enter the 6-digit code sent at signup, or request a new one. */
export function OtpCard({ channel, title, target, verified, disabled, onVerified }: OtpCardProps) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"verify" | "resend" | null>(null);
  const inputId = `otp-${channel}`;

  if (verified) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="size-5 text-success" /> {title}
          </CardTitle>
          <CardDescription>{target} is verified.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  async function verify() {
    setError(null);
    setBusy("verify");
    try {
      await api.post("/auth/verify-otp", { channel, code });
      toast.success(`${title}: done`);
      setCode("");
      onVerified();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function resend() {
    setError(null);
    setBusy("resend");
    try {
      await api.post("/auth/resend-otp", { channel });
      toast.success(`New code sent to ${target}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>
          We sent a 6-digit code to <span className="font-medium text-foreground">{target}</span>. It expires in 5 minutes.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void verify();
          }}
        >
          <Field data-invalid={!!error}>
            <FieldLabel htmlFor={inputId}>Code</FieldLabel>
            <div className="flex gap-2">
              <Input
                id={inputId}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                aria-invalid={!!error}
                disabled={disabled}
                className="max-w-36 tracking-widest"
              />
              <Button type="submit" disabled={disabled || code.length !== 6 || busy !== null}>
                {busy === "verify" && <Spinner />}
                Verify
              </Button>
            </div>
            <FieldError>{error}</FieldError>
          </Field>
          <Button type="button" variant="link" className="h-auto self-start p-0" onClick={() => void resend()} disabled={disabled || busy !== null}>
            {busy === "resend" && <Spinner />}
            Send a new code
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
