"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { CATEGORY_LABELS, CONDITION_LABELS, PRODUCT_CATEGORIES, PRODUCT_CONDITIONS } from "@qisttech/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

const ANY = "any";
const sortLabels = { newest: "Newest", price_asc: "Price: low to high", price_desc: "Price: high to low" } as const;

/** Filters live in the URL, so results are shareable and rendered on the server. */
export function CatalogFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [minPrice, setMinPrice] = useState(params.get("minPrice") ?? "");
  const [maxPrice, setMaxPrice] = useState(params.get("maxPrice") ?? "");

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v && v !== ANY) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  const category = params.get("category");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Category">
        {[null, ...PRODUCT_CATEGORIES.filter((c) => c !== "other")].map((c) => {
          const active = category === c || (!category && c === null);
          return (
            <button
              key={c ?? "all"}
              type="button"
              aria-pressed={active}
              onClick={() => update({ category: c })}
              className={cn(
                "h-9 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
              )}
            >
              {c ? `${CATEGORY_LABELS[c]}s` : "All"}
            </button>
          );
        })}
        {pending && <Spinner className="ml-1" />}
      </div>

      <form
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: q.trim() || null, minPrice: minPrice || null, maxPrice: maxPrice || null });
        }}
      >
        <div className="relative">
          <Label htmlFor="catalog-q" className="sr-only">
            Search
          </Label>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input id="catalog-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Dell, iPhone, ThinkPad…" className="pl-9" />
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="catalog-min" className="sr-only">
            Minimum price
          </Label>
          <Input id="catalog-min" inputMode="numeric" value={minPrice} onChange={(e) => setMinPrice(e.target.value.replace(/\D/g, ""))} placeholder="Min Rs." className="w-28" />
          <span className="text-muted-foreground" aria-hidden>
            –
          </span>
          <Label htmlFor="catalog-max" className="sr-only">
            Maximum price
          </Label>
          <Input id="catalog-max" inputMode="numeric" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value.replace(/\D/g, ""))} placeholder="Max Rs." className="w-28" />
        </div>
        <Select value={params.get("condition") ?? ANY} onValueChange={(v) => update({ condition: v })}>
          <SelectTrigger aria-label="Condition" className="w-full lg:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Any condition</SelectItem>
            {PRODUCT_CONDITIONS.map((c) => (
              <SelectItem key={c} value={c}>
                {CONDITION_LABELS[c]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={params.get("sort") ?? "newest"} onValueChange={(v) => update({ sort: v === "newest" ? null : v })}>
          <SelectTrigger aria-label="Sort" className="w-full lg:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(sortLabels).map(([v, l]) => (
              <SelectItem key={v} value={v}>
                {l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="submit" variant="secondary">
          Apply
        </Button>
      </form>
    </div>
  );
}
