"use client";

import { ArrowLeft, CheckCircle2, ExternalLink, XCircle } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { rejectVerificationSchema, type DocumentType, type VerificationDetail } from "@qisttech/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, unwrap } from "@/lib/api";

const documentLabels: Record<DocumentType, string> = {
  cnic_front: "CNIC front",
  cnic_back: "CNIC back",
  selfie: "Selfie",
  student_id: "Student ID",
};

const redFlags = [
  "Name on CNIC matches the account name",
  "Selfie matches the CNIC photo",
  "CNIC number on the card matches the one entered",
  "No signs of editing (blur, mismatched fonts, cropped corners)",
  "Student ID shows the same university and is current",
];

export function VerificationReview() {
  const { userId } = useParams<{ userId: string }>();
  const router = useRouter();
  const [detail, setDetail] = useState<VerificationDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);

  useEffect(() => {
    unwrap<VerificationDetail>(api.get(`/admin/verification/${userId}`))
      .then(setDetail)
      .catch((err) => setError(errorMessage(err)));
  }, [userId]);

  async function approve() {
    setApproving(true);
    try {
      await api.put(`/admin/verification/${userId}/approve`);
      toast.success(`${detail?.fullName} is verified`);
      router.push("/admin/verification");
    } catch (err) {
      toast.error(errorMessage(err));
      setApproving(false);
    }
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }
  if (!detail) return <Skeleton className="h-96" />;

  const reviewable = detail.verificationStatus === "pending" && !!detail.submittedAt;

  return (
    <div className="flex flex-col gap-6">
      <Button variant="ghost" size="sm" className="self-start" asChild>
        <Link href="/admin/verification">
          <ArrowLeft /> Back to queue
        </Link>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{detail.fullName}</h1>
          <p className="text-sm text-muted-foreground">
            {detail.role === "customer_student" ? "Student" : "General public"} · {detail.email} · {detail.phone}
          </p>
        </div>
        {reviewable ? (
          <div className="flex gap-2">
            <RejectDialog userId={userId} name={detail.fullName} onDone={() => router.push("/admin/verification")} />
            <Button onClick={() => void approve()} disabled={approving}>
              {approving ? <Spinner /> : <CheckCircle2 />}
              Approve
            </Button>
          </div>
        ) : (
          <Badge variant="secondary" className="capitalize">
            {detail.verificationStatus}
          </Badge>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Documents</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {(Object.keys(documentLabels) as DocumentType[])
              .filter((t) => t !== "student_id" || detail.role === "customer_student")
              .map((type) => {
                const url = detail.documents[type];
                return (
                  <figure key={type} className="flex flex-col gap-2">
                    <figcaption className="flex items-center justify-between text-sm font-medium">
                      {documentLabels[type]}
                      {url && (
                        <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                          Full size <ExternalLink className="size-3" />
                        </a>
                      )}
                    </figcaption>
                    {url ? (
                      // Signed, short-lived private links: plain <img> so Next's image optimizer never caches copies.
                      // oxlint-disable-next-line nextjs/no-img-element
                      <img src={url} alt={`${documentLabels[type]} of ${detail.fullName}`} className="aspect-[4/3] w-full rounded-md border bg-muted object-contain" />
                    ) : (
                      <div className="flex aspect-[4/3] items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
                        Not uploaded
                      </div>
                    )}
                  </figure>
                );
              })}
            <p className="text-xs text-muted-foreground sm:col-span-2">Links expire after 15 minutes. Reload the page if images stop loading.</p>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3 text-sm">
                <Detail label="CNIC number" value={detail.cnicNumber} mono />
                <Detail label="Phone verified" value={<Check ok={detail.phoneVerified} />} />
                {detail.student && (
                  <>
                    <Detail label="University" value={detail.student.universityName} />
                    <Detail label="University email" value={detail.student.universityEmail} />
                    <Detail label="Email verified" value={<Check ok={detail.student.emailVerified} />} />
                    <Detail label="Program / semester" value={[detail.student.program, detail.student.semester].filter(Boolean).join(", ") || "—"} />
                  </>
                )}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Guarantor</CardTitle>
            </CardHeader>
            <CardContent>
              {detail.guarantor ? (
                <dl className="grid gap-3 text-sm">
                  <Detail label="Name" value={detail.guarantor.fullName} />
                  <Detail label="Relationship" value={<span className="capitalize">{detail.guarantor.relationship}</span>} />
                  <Detail label="CNIC" value={detail.guarantor.cnicNumber} mono />
                  <Detail label="Phone" value={detail.guarantor.phone} mono />
                </dl>
              ) : (
                <p className="text-sm text-muted-foreground">None added.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Check before approving</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">
                {redFlags.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Detail({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={mono ? "font-mono tabular-nums" : "text-right"}>{value ?? "—"}</dd>
    </div>
  );
}

function Check({ ok }: { ok: boolean }) {
  return ok ? (
    <span className="inline-flex items-center gap-1 text-success">
      <CheckCircle2 className="size-4" aria-hidden /> Yes
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-destructive">
      <XCircle className="size-4" aria-hidden /> No
    </span>
  );
}

function RejectDialog({ userId, name, onDone }: { userId: string; name: string; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function reject() {
    const parsed = rejectVerificationSchema.safeParse({ reason });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a reason");
      return;
    }
    setBusy(true);
    try {
      await api.put(`/admin/verification/${userId}/reject`, parsed.data);
      toast.success(`${name} was asked to fix their details`);
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <XCircle /> Reject
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reject {name}?</DialogTitle>
          <DialogDescription>
            They&apos;ll get this reason by SMS and email, and can fix their details and submit again.
          </DialogDescription>
        </DialogHeader>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="reject-reason">Reason</FieldLabel>
          <Textarea
            id="reject-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. The CNIC photo is blurry. Please upload a clearer photo."
            aria-invalid={!!error}
          />
          <FieldError>{error}</FieldError>
        </Field>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button variant="destructive" onClick={() => void reject()} disabled={busy}>
            {busy && <Spinner />}
            Reject
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
