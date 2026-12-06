"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CATEGORY_LABELS, CONDITION_LABELS, formatRupees, type AdminProductListItem, type ApprovalStatus } from "@qisttech/shared";
import { ApprovalBadge, AvailabilityBadge } from "@/components/products/status-badges";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorMessage, unwrap } from "@/lib/api";

type Tab = ApprovalStatus | "all";
const tabs: { value: Tab; label: string }[] = [
  { value: "pending", label: "Waiting for review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Changes needed" },
  { value: "all", label: "All" },
];

export default function AdminProductsPage() {
  const [tab, setTab] = useState<Tab>("pending");
  const [items, setItems] = useState<AdminProductListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    unwrap<AdminProductListItem[]>(api.get("/admin/products", { params: tab === "all" ? {} : { status: tab } }))
      .then((data) => !cancelled && setItems(data))
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [tab]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
        <p className="text-sm text-muted-foreground">Every new product, and every content change to a live one, needs approval here.</p>
      </div>

      <Tabs
        value={tab}
        onValueChange={(v) => {
          setItems(null);
          setError(null);
          setTab(v as Tab);
        }}
      >
        <TabsList>
          {tabs.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {!items && !error && <Skeleton className="h-64" />}
      {items?.length === 0 && (
        <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
          {tab === "pending" ? "Nothing waiting for review." : "No products here."}
        </p>
      )}
      {items && items.length > 0 && (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Partner</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="relative size-12 shrink-0 overflow-hidden rounded-md border bg-muted">
                        {p.image && <Image src={p.image} alt="" fill sizes="48px" className="object-cover" />}
                      </div>
                      <div className="min-w-0">
                        <Link href={`/admin/products/${p.id}`} className="font-medium underline-offset-4 hover:underline">
                          {p.name}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {CATEGORY_LABELS[p.category]} · {CONDITION_LABELS[p.condition]}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{p.partnerName}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatRupees(p.price)}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <ApprovalBadge status={p.approvalStatus} />
                      <AvailabilityBadge availability={p.availability} />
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
