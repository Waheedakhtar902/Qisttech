import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { CatalogPage } from "@qisttech/shared";
import { ProductCard } from "@/components/catalog/product-card";
import { Skeleton } from "@/components/ui/skeleton";
import { serverGet } from "@/lib/server-api";

const SHOWN = 8;

/** Newest approved products, rendered on the server. Streams in behind <Suspense> on the homepage. */
export async function LatestProducts() {
  let items: CatalogPage["items"] = [];
  try {
    items = (await serverGet<CatalogPage>("/catalog/products?sort=newest&page=1"))?.items.slice(0, SHOWN) ?? [];
  } catch {
    // The rest of the homepage still works if the catalog can't load.
  }

  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed bg-card p-10 text-center text-muted-foreground">
        New products are on their way. Our partner shops are adding quality-checked items.
      </p>
    );
  }

  return (
    // Phones: a horizontal scroll row. Larger screens: a grid.
    <ul className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
      {items.map((p) => (
        <li key={p.id} className="w-[70%] shrink-0 snap-start sm:w-auto">
          <ProductCard product={p} className="h-full" />
        </li>
      ))}
    </ul>
  );
}

export function LatestProductsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="aspect-[3/4] rounded-xl" />
      ))}
    </div>
  );
}

export function LatestProductsHeader() {
  return (
    <div className="flex items-end justify-between gap-4">
      <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Fresh in the catalog</h2>
      <Link href="/products" className="flex items-center gap-1 font-medium text-primary hover:underline">
        View all <ArrowRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}
