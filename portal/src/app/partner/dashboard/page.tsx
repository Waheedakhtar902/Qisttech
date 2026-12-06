"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { PartnerStats } from "@qisttech/shared";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api, unwrap } from "@/lib/api";

const tiles: { key: Exclude<keyof PartnerStats, "ordersToPrepare">; label: string }[] = [
  { key: "live", label: "Live in the catalog" },
  { key: "pendingApproval", label: "Waiting for review" },
  { key: "rejected", label: "Need changes" },
  { key: "outOfStock", label: "Out of stock" },
];

export default function PartnerDashboard() {
  const [stats, setStats] = useState<PartnerStats | null>(null);

  useEffect(() => {
    unwrap<PartnerStats>(api.get("/partner/stats"))
      .then(setStats)
      .catch(() => setStats({ live: 0, pendingApproval: 0, rejected: 0, outOfStock: 0, ordersToPrepare: 0 }));
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <Button asChild>
          <Link href="/partner/products/new">
            <Plus /> Add product
          </Link>
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.key} href="/partner/products" className="rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            <Card className="transition-colors hover:bg-accent/50">
              <CardHeader>
                <CardDescription>{t.label}</CardDescription>
                <CardTitle className="text-3xl tabular-nums">{stats ? stats[t.key] : <Skeleton className="h-9 w-12" />}</CardTitle>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
      <Link href="/partner/orders" className="rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
        <Card className="border-primary/30 transition-colors hover:bg-accent/50">
          <CardHeader>
            <CardDescription>Orders to prepare</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{stats ? stats.ordersToPrepare : <Skeleton className="h-9 w-12" />}</CardTitle>
          </CardHeader>
        </Card>
      </Link>
    </div>
  );
}
