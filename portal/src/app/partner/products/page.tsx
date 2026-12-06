"use client";

import { Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CATEGORY_LABELS, CONDITION_LABELS, formatRupees, type ManagedProduct } from "@qisttech/shared";
import { ApprovalBadge } from "@/components/products/status-badges";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, errorMessage, unwrap } from "@/lib/api";

export default function PartnerProductsPage() {
  const [products, setProducts] = useState<ManagedProduct[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    unwrap<ManagedProduct[]>(api.get("/partner/products"))
      .then(setProducts)
      .catch((err) => setError(errorMessage(err)));
  }, []);

  async function toggleStock(p: ManagedProduct, inStock: boolean) {
    try {
      const updated = await unwrap<ManagedProduct>(
        api.patch(`/partner/products/${p.id}/availability`, { availability: inStock ? "in_stock" : "out_of_stock" }),
      );
      setProducts((list) => list?.map((x) => (x.id === p.id ? updated : x)) ?? null);
      toast.success(inStock ? `${p.name} is in stock` : `${p.name} is hidden from the catalog`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
          <p className="text-sm text-muted-foreground">New products and content changes are reviewed by QistTech before they go live.</p>
        </div>
        <Button asChild>
          <Link href="/partner/products/new">
            <Plus /> Add product
          </Link>
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {!products && !error && <Skeleton className="h-64" />}
      {products?.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">No products yet</p>
          <p className="text-sm text-muted-foreground">Add your first product with at least 4 photos.</p>
          <Button asChild>
            <Link href="/partner/products/new">
              <Plus /> Add product
            </Link>
          </Button>
        </div>
      )}

      {products && products.length > 0 && (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>In stock</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="relative size-12 shrink-0 overflow-hidden rounded-md border bg-muted">
                        {p.images[0] && <Image src={p.images[0].url} alt="" fill sizes="48px" className="object-cover" />}
                      </div>
                      <div className="min-w-0">
                        <Link href={`/partner/products/${p.id}`} className="font-medium underline-offset-4 hover:underline">
                          {p.name}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {CATEGORY_LABELS[p.category]} · {CONDITION_LABELS[p.condition]}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatRupees(p.price)}</TableCell>
                  <TableCell>
                    <ApprovalBadge status={p.approvalStatus} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Switch
                        id={`stock-${p.id}`}
                        checked={p.availability === "in_stock"}
                        onCheckedChange={(v) => void toggleStock(p, v)}
                      />
                      <Label htmlFor={`stock-${p.id}`} className="sr-only">
                        {p.name} in stock
                      </Label>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
