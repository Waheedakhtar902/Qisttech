"use client";

import { ArrowLeft, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { ManagedProduct } from "@qisttech/shared";
import { ProductForm } from "@/components/products/product-form";
import { ApprovalBadge } from "@/components/products/status-badges";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { api, errorMessage, unwrap } from "@/lib/api";

export function EditProduct() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [product, setProduct] = useState<ManagedProduct | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    unwrap<ManagedProduct>(api.get(`/partner/products/${id}`))
      .then(setProduct)
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  if (error) {
    return (
      <Alert variant="destructive" className="mx-auto max-w-4xl">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }
  if (!product) return <Skeleton className="mx-auto h-96 w-full max-w-4xl" />;

  async function setStock(inStock: boolean) {
    try {
      setProduct(
        await unwrap<ManagedProduct>(
          api.patch(`/partner/products/${id}/availability`, { availability: inStock ? "in_stock" : "out_of_stock" }),
        ),
      );
      toast.success(inStock ? "Marked in stock" : "Marked out of stock: hidden from the catalog");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <Button variant="ghost" size="sm" className="self-start" asChild>
        <Link href="/partner/products">
          <ArrowLeft /> Products
        </Link>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{product.name}</h1>
          <ApprovalBadge status={product.approvalStatus} />
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Switch id="in-stock" checked={product.availability === "in_stock"} onCheckedChange={(v) => void setStock(v)} />
            <Label htmlFor="in-stock">In stock</Label>
          </div>
          <DeleteDialog name={product.name} onConfirm={async () => {
            await api.delete(`/partner/products/${id}`);
            toast.success(`${product.name} deleted`);
            router.push("/partner/products");
          }} />
        </div>
      </div>

      {product.approvalStatus === "rejected" && product.rejectionReason && (
        <Alert variant="destructive">
          <AlertTitle>QistTech asked for changes</AlertTitle>
          <AlertDescription>{product.rejectionReason} Save your changes below to submit it again.</AlertDescription>
        </Alert>
      )}
      {product.approvalStatus === "approved" && (
        <Alert>
          <AlertTitle>This product is live</AlertTitle>
          <AlertDescription>
            Price changes go live straight away. Changing photos, details, specs or options sends it back for review and hides it until approved.
          </AlertDescription>
        </Alert>
      )}

      <ProductForm
        key={product.updatedAt}
        product={product}
        submitLabel={product.approvalStatus === "approved" ? "Save changes" : "Save and submit for review"}
        onSubmit={async (body) => {
          const updated = await unwrap<ManagedProduct>(api.put(`/partner/products/${id}`, body));
          setProduct(updated);
          toast.success(
            updated.approvalStatus === "approved" ? "Saved. Changes are live." : "Saved and sent for review",
          );
        }}
      />
    </div>
  );
}

function DeleteDialog({ name, onConfirm }: { name: string; onConfirm: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Trash2 /> Delete
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {name}?</DialogTitle>
          <DialogDescription>It disappears from the catalog and your product list. Orders already placed aren&apos;t affected.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
              } catch (err) {
                toast.error(errorMessage(err));
                setBusy(false);
              }
            }}
          >
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
