"use client";

import { ArrowLeft, CheckCircle2, Pencil, XCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CATEGORY_LABELS,
  CONDITION_DESCRIPTIONS,
  CONDITION_LABELS,
  PRODUCT_CONDITIONS,
  adminProductEditSchema,
  formatRupees,
  rejectProductSchema,
  type AdminProduct,
  type ProductCondition,
} from "@qisttech/shared";
import { ApprovalBadge, AvailabilityBadge } from "@/components/products/status-badges";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, unwrap } from "@/lib/api";

export function ProductReview() {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);

  useEffect(() => {
    unwrap<AdminProduct>(api.get(`/admin/products/${id}`))
      .then(setProduct)
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }
  if (!product) return <Skeleton className="h-96" />;

  async function approve() {
    setApproving(true);
    try {
      setProduct(await unwrap<AdminProduct>(api.put(`/admin/products/${id}/approve`)));
      toast.success("Approved. The partner has been notified.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setApproving(false);
    }
  }

  const specs = Object.entries(product.specs);
  const options = (
    [
      ["Colors", product.colorOptions],
      ["Storage", product.storageOptions],
      ["RAM", product.ramOptions],
    ] as const
  ).filter(([, list]) => list.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <Button variant="ghost" size="sm" className="self-start" asChild>
        <Link href="/admin/products">
          <ArrowLeft /> Products
        </Link>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{product.name}</h1>
          <p className="text-sm text-muted-foreground">
            {product.partner.businessName} · {CATEGORY_LABELS[product.category]} · {formatRupees(product.price)}
          </p>
          <div className="flex gap-1">
            <ApprovalBadge status={product.approvalStatus} />
            <AvailabilityBadge availability={product.availability} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <EditDialog product={product} onSaved={setProduct} />
          {product.approvalStatus !== "rejected" && (
            <RejectDialog product={product} onDone={setProduct} />
          )}
          {product.approvalStatus === "pending" && (
            <Button onClick={() => void approve()} disabled={approving}>
              {approving ? <Spinner /> : <CheckCircle2 />}
              Approve
            </Button>
          )}
        </div>
      </div>

      {product.approvalStatus === "rejected" && product.rejectionReason && (
        <Alert variant="destructive">
          <AlertDescription>Sent back to the partner: {product.rejectionReason}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Photos ({product.images.length})</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {product.images.map((img, i) => (
              <a key={img.key} href={img.url} target="_blank" rel="noreferrer" className="relative aspect-square overflow-hidden rounded-md border bg-muted">
                <Image src={img.url} alt={`${product.name} photo ${i + 1}`} fill sizes="300px" className="object-cover" />
              </a>
            ))}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3 text-sm">
                <Row label="Brand / model" value={[product.brand, product.model].filter(Boolean).join(" ") || "—"} />
                <Row label="Condition" value={`${CONDITION_LABELS[product.condition]}: ${CONDITION_DESCRIPTIONS[product.condition]}`} />
                {specs.map(([k, v]) => (
                  <Row key={k} label={k} value={v} />
                ))}
                {options.map(([k, list]) => (
                  <Row key={k} label={k} value={list.join(", ")} />
                ))}
              </dl>
              {product.description && <p className="mt-4 text-sm whitespace-pre-line text-muted-foreground">{product.description}</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Check before approving</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">
                <li>Photos show the actual item, not stock images</li>
                <li>Condition grade matches the photos</li>
                <li>Specs are complete and plausible</li>
                <li>Price is in line with the market</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>

      {product.edits.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Admin edit history</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="flex flex-col gap-3 text-sm">
              {product.edits.map((e) => (
                <li key={e.id} className="rounded-md border p-3">
                  <div className="font-medium">
                    {e.editedBy} · {new Date(e.createdAt).toLocaleString("en-PK")}
                  </div>
                  <ul className="mt-1 text-muted-foreground">
                    {Object.entries(e.changes).map(([field, c]) => (
                      <li key={field}>
                        {field}: {display(field, c.from)} → {display(field, c.to)}
                      </li>
                    ))}
                  </ul>
                  {e.reason && <div className="mt-1">Reason: {e.reason}</div>}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function display(field: string, value: unknown): string {
  if (field === "price" && typeof value === "number") return formatRupees(value);
  if (field === "condition" && typeof value === "string") return CONDITION_LABELS[value as ProductCondition] ?? value;
  if (value === null || value === undefined || value === "") return "—";
  return typeof value === "string" ? value : JSON.stringify(value);
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}

function RejectDialog({ product, onDone }: { product: AdminProduct; onDone: (p: AdminProduct) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const live = product.approvalStatus === "approved";

  async function reject() {
    const parsed = rejectProductSchema.safeParse({ reason });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Enter a reason");
    setBusy(true);
    try {
      onDone(await unwrap<AdminProduct>(api.put(`/admin/products/${product.id}/reject`, parsed.data)));
      toast.success(live ? "Taken down. The partner has been told why." : "Sent back to the partner");
      setOpen(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <XCircle /> {live ? "Take down" : "Reject"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{live ? "Take this product down?" : "Send back to the partner?"}</DialogTitle>
          <DialogDescription>The partner gets your reason by email and can fix the listing and resubmit.</DialogDescription>
        </DialogHeader>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="reject-reason">What needs fixing</FieldLabel>
          <Textarea id="reject-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Photos are blurry. Please upload clear photos of the actual laptop." aria-invalid={!!error} />
          <FieldError>{error}</FieldError>
        </Field>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button variant="destructive" onClick={() => void reject()} disabled={busy}>
            {busy && <Spinner />}
            {live ? "Take down" : "Reject"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** FR-87: admin edits price and key details. Every save is logged and the partner is notified. */
function EditDialog({ product, onSaved }: { product: AdminProduct; onSaved: (p: AdminProduct) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(product.name);
  const [price, setPrice] = useState(String(product.price));
  const [condition, setCondition] = useState<ProductCondition>(product.condition);
  const [description, setDescription] = useState(product.description ?? "");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    const changes: Record<string, unknown> = {};
    if (name !== product.name) changes.name = name;
    if (price.replace(/[,\s]/g, "") !== String(product.price)) changes.price = price.replace(/[,\s]/g, "");
    if (condition !== product.condition) changes.condition = condition;
    if (description !== (product.description ?? "")) changes.description = description;
    const parsed = adminProductEditSchema.safeParse({ ...changes, reason });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check the fields");
    setBusy(true);
    try {
      onSaved(await unwrap<AdminProduct>(api.put(`/admin/products/${product.id}`, { ...changes, reason })));
      toast.success("Saved and logged. The partner has been notified.");
      setReason("");
      setOpen(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); setError(null); }}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Pencil /> Edit
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit product</DialogTitle>
          <DialogDescription>Changes are logged with your name and the partner is emailed. Orders already placed keep their price.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="e-name">Name</FieldLabel>
            <Input id="e-name" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="e-price">Price (Rs.)</FieldLabel>
              <Input id="e-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d,]/g, ""))} />
            </Field>
            <Field>
              <FieldLabel htmlFor="e-condition">Condition</FieldLabel>
              <Select value={condition} onValueChange={(v) => setCondition(v as ProductCondition)}>
                <SelectTrigger id="e-condition" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRODUCT_CONDITIONS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {CONDITION_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor="e-description">Description</FieldLabel>
            <Textarea id="e-description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <Field data-invalid={!!error}>
            <FieldLabel htmlFor="e-reason">Reason for the change</FieldLabel>
            <Input id="e-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Market price dropped" aria-invalid={!!error} />
            <FieldDescription>The partner sees this.</FieldDescription>
            <FieldError>{error}</FieldError>
          </Field>
        </FieldGroup>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button onClick={() => void save()} disabled={busy}>
            {busy && <Spinner />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
