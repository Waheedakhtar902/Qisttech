"use client";

import { CheckCircle2, Circle, Clock, ShieldCheck, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type { AccountMe, DocumentType } from "@qisttech/shared";
import { CnicForm, GuarantorForm } from "@/components/account/details-forms";
import { DocumentUpload } from "@/components/account/document-upload";
import { OtpCard } from "@/components/account/otp-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage, refreshSession, unwrap } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";

const documents: { type: DocumentType; label: string; hint: string; studentOnly?: boolean }[] = [
  { type: "cnic_front", label: "CNIC front", hint: "Clear photo, all four corners visible." },
  { type: "cnic_back", label: "CNIC back", hint: "Clear photo, all four corners visible." },
  { type: "selfie", label: "Selfie", hint: "Your face clearly visible, good light, no sunglasses." },
  { type: "student_id", label: "Student ID card", hint: "Your current university ID card.", studentOnly: true },
];

export default function AccountPage() {
  const router = useRouter();
  const { status, session } = useAuth();
  const [me, setMe] = useState<AccountMe | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      setMe(await unwrap<AccountMe>(api.get("/account/me")));
      setLoadError(null);
    } catch (err) {
      setLoadError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    if (status === "anonymous") router.replace("/login?next=/account");
    if (status !== "authenticated") return;
    let cancelled = false;
    unwrap<AccountMe>(api.get("/account/me"))
      .then((data) => !cancelled && setMe(data))
      .catch((err) => !cancelled && setLoadError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [status, router]);

  // Once approved, refresh the session so the access token carries `verified: true`.
  useEffect(() => {
    if (me?.verificationStatus === "approved" && session && !session.user.verified) {
      void refreshSession().then((s) => s && useAuth.getState().setSession(s));
    }
  }, [me?.verificationStatus, session]);

  if (loadError) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 py-12">
        <Alert variant="destructive">
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      </main>
    );
  }

  if (!me) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-12">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </main>
    );
  }

  const isStudent = me.role === "customer_student";
  const locked = !me.editable;
  const done = (key: string) => me.checklist.find((i) => i.key === key)?.done ?? false;
  const remaining = me.checklist.filter((i) => !i.done).length;

  async function submit() {
    setSubmitting(true);
    try {
      setMe(await unwrap<AccountMe>(api.post("/account/verification/submit")));
      toast.success("Submitted. We'll review your details within 24 hours.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Hi, {me.fullName.split(" ")[0]}</h1>
        <p className="text-sm text-muted-foreground">{me.email}</p>
      </div>

      <StatusBanner me={me} />

      {me.verificationStatus !== "approved" && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Get verified</CardTitle>
              <CardDescription>
                {locked
                  ? "Your details are with our team."
                  : remaining === 0
                    ? "Everything is ready. Submit your details for review."
                    : `${remaining} step${remaining === 1 ? "" : "s"} left before you can submit.`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-2 sm:grid-cols-2">
                {me.checklist.map((item) => (
                  <li key={item.key} className="flex items-center gap-2 text-sm">
                    {item.done ? (
                      <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
                    ) : (
                      <Circle className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    )}
                    <span className={item.done ? "text-muted-foreground" : undefined}>{item.label}</span>
                    <span className="sr-only">{item.done ? "(done)" : "(to do)"}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <OtpCard channel="phone" title="Phone number" target={me.phone} verified={done("phone")} disabled={locked} onVerified={load} />
          {isStudent && me.student && (
            <OtpCard
              channel="university_email"
              title="University email"
              target={me.student.universityEmail}
              verified={done("university_email")}
              disabled={locked}
              onVerified={load}
            />
          )}

          <Card>
            <CardHeader>
              <CardTitle>Identity documents</CardTitle>
              <CardDescription>Only the QistTech verification team can see these. They are never shared with shops.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <CnicForm me={me} disabled={locked} onSaved={setMe} />
              {documents
                .filter((d) => !d.studentOnly || isStudent)
                .map((d) => (
                  <DocumentUpload key={d.type} {...d} done={done(d.type)} disabled={locked} onUploaded={setMe} />
                ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Guarantor</CardTitle>
              <CardDescription>
                A parent or guardian we can contact if a payment is more than 7 days late. We won&apos;t contact them otherwise.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <GuarantorForm me={me} disabled={locked} onSaved={setMe} />
            </CardContent>
          </Card>

          {!locked && (
            <Button size="lg" onClick={() => void submit()} disabled={!me.canSubmit || submitting}>
              {submitting && <Spinner />}
              Submit for verification
            </Button>
          )}
        </>
      )}
    </main>
  );
}

function StatusBanner({ me }: { me: AccountMe }) {
  if (me.verificationStatus === "approved") {
    return (
      <Alert>
        <ShieldCheck className="text-success" />
        <AlertTitle>You&apos;re verified</AlertTitle>
        <AlertDescription>You can now buy on 3 or 6 month installments. The catalog is coming soon.</AlertDescription>
      </Alert>
    );
  }
  if (me.verificationStatus === "rejected") {
    return (
      <Alert variant="destructive">
        <XCircle />
        <AlertTitle>We couldn&apos;t verify your account</AlertTitle>
        <AlertDescription>
          {me.rejectionReason} Update the details below and submit again.
        </AlertDescription>
      </Alert>
    );
  }
  if (me.verificationSubmittedAt) {
    return (
      <Alert>
        <Clock />
        <AlertTitle>Under review</AlertTitle>
        <AlertDescription>
          Submitted {new Date(me.verificationSubmittedAt).toLocaleString("en-PK")}. We usually review within 24 hours and
          will text and email you.
        </AlertDescription>
      </Alert>
    );
  }
  return null;
}
