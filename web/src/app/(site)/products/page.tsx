import Link from "next/link";
import { Suspense } from "react";
import { catalogQuerySchema, type CatalogPage } from "@qisttech/shared";
import { CatalogFilters } from "@/components/catalog/catalog-filters";
import { ProductCard } from "@/components/catalog/product-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { serverGet } from "@/lib/server-api";

export const metadata = {
  title: "Browse products — QistTech",
  description: "Quality-checked laptops, phones and tablets in Lahore. Pay over 3 or 6 months, no credit card needed.",
};

export default function CatalogPage({ searchParams }: PageProps<"/products">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10">
      <section className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Browse products</h1>
        <p className="text-muted-foreground">Every item is quality-checked before delivery. Pay over 3 or 6 months.</p>
      </section>

      {/* Both read the URL's search params, so each streams in behind its own boundary. */}
      <Suspense fallback={<Skeleton className="h-24" />}>
        <CatalogFilters />
      </Suspense>
      <Suspense fallback={<GridSkeleton />}>
        <CatalogResults searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function CatalogResults({ searchParams }: { searchParams: PageProps<"/products">["searchParams"] }) {
  const raw = await searchParams;
  const flat = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const parsed = catalogQuerySchema.safeParse(flat);
  const query = parsed.success ? parsed.data : catalogQuerySchema.parse({});
  const qs = new URLSearchParams(
    Object.entries(query)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, String(v)]),
  );

  let data: CatalogPage | null;
  try {
    data = await serverGet<CatalogPage>(`/catalog/products?${qs}`);
  } catch {
    return <p className="rounded-lg border p-8 text-center text-muted-foreground">The catalog can&apos;t load right now. Please try again in a minute.</p>;
  }
  if (!data || data.items.length === 0) {
    const filtered = Object.keys(flat).length > 0;
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-12 text-center">
        <p className="font-medium">{filtered ? "Nothing matches those filters" : "New products are on their way"}</p>
        <p className="text-sm text-muted-foreground">
          {filtered ? "Try a wider price range or another category." : "Our partner shops are adding quality-checked items. Check back soon."}
        </p>
        {filtered && (
          <Button variant="outline" asChild>
            <Link href="/products">Clear filters</Link>
          </Button>
        )}
      </div>
    );
  }

  const pages = Math.ceil(data.total / data.pageSize);
  const pageHref = (page: number) => {
    const next = new URLSearchParams(qs);
    if (page > 1) next.set("page", String(page));
    else next.delete("page");
    if (next.get("sort") === "newest") next.delete("sort");
    const s = next.toString();
    return s ? `/products?${s}` : "/products";
  };

  return (
    <section aria-label="Products" className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">
        {data.total} product{data.total === 1 ? "" : "s"}
      </p>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {data.items.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-center gap-2">
          {data.page > 1 && (
            <Button variant="outline" asChild>
              <Link href={pageHref(data.page - 1)}>Previous</Link>
            </Button>
          )}
          <span className="px-2 text-sm text-muted-foreground">
            Page {data.page} of {pages}
          </span>
          {data.page < pages && (
            <Button variant="outline" asChild>
              <Link href={pageHref(data.page + 1)}>Next</Link>
            </Button>
          )}
        </nav>
      )}
    </section>
  );
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} className="aspect-[3/4] rounded-xl" />
      ))}
    </div>
  );
}
