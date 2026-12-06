import { ArrowLeft, BadgeCheck, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  CATEGORY_LABELS,
  CONDITION_DESCRIPTIONS,
  CONDITION_LABELS,
  formatRupees,
  type CatalogProductDetail,
} from "@qisttech/shared";
import { PlanCalculator } from "@/components/catalog/plan-calculator";
import { ProductGallery } from "@/components/catalog/product-gallery";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { serverGet } from "@/lib/server-api";

export default function ProductPage({ params }: PageProps<"/products/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8">
      <Button variant="ghost" size="sm" className="self-start" asChild>
        <Link href="/products">
          <ArrowLeft /> All products
        </Link>
      </Button>
      {/* The product id comes from the request, so the details stream in behind Suspense. */}
      <Suspense fallback={<DetailSkeleton />}>
        <ProductDetail params={params} />
      </Suspense>
    </main>
  );
}

async function ProductDetail({ params }: { params: PageProps<"/products/[id]">["params"] }) {
  const { id } = await params;
  const product = /^[0-9a-f-]{36}$/i.test(id) ? await serverGet<CatalogProductDetail>(`/catalog/products/${id}`) : null;
  if (!product) notFound();

  const specs = Object.entries(product.specs);
  const options = (
    [
      ["Colors", product.colorOptions],
      ["Storage", product.storageOptions],
      ["RAM", product.ramOptions],
    ] as const
  ).filter(([, list]) => list.length > 0);

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <ProductGallery images={product.images} name={product.name} />

      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="rounded-full bg-highlight px-2.5 py-0.5 text-xs font-semibold text-highlight-foreground">
              {CONDITION_LABELS[product.condition]}
            </span>
            {CATEGORY_LABELS[product.category]}
            {product.brand && ` · ${product.brand}`}
            {product.model && ` ${product.model}`}
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{product.name}</h1>
          <p className="text-2xl font-semibold tabular-nums">
            {formatRupees(product.price)} <span className="text-base font-normal text-muted-foreground">cash price</span>
          </p>
          <p className="text-sm text-muted-foreground">{CONDITION_DESCRIPTIONS[product.condition]}</p>
        </div>

        <PlanCalculator productId={product.id} />

        {options.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="font-semibold">Available options</h2>
            {options.map(([label, list]) => (
              <div key={label} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="w-16 text-muted-foreground">{label}</span>
                {list.map((o) => (
                  <span key={o} className="rounded-md border bg-card px-2.5 py-1">
                    {o}
                  </span>
                ))}
              </div>
            ))}
          </section>
        )}

        {specs.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="font-semibold">Specifications</h2>
            <dl className="divide-y rounded-lg border bg-card text-sm">
              {specs.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {product.description && (
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold">About this item</h2>
            <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">{product.description}</p>
          </section>
        )}

        <ul className="flex flex-col gap-2 rounded-lg bg-secondary/50 p-4 text-sm">
          <li className="flex gap-2">
            <BadgeCheck className="size-4 shrink-0 translate-y-0.5 text-primary" aria-hidden />
            QistTech checks every item before it&apos;s delivered to you.
          </li>
          <li className="flex gap-2">
            <ShieldCheck className="size-4 shrink-0 translate-y-0.5 text-primary" aria-hidden />
            Your price is locked when you order. It never goes up later.
          </li>
        </ul>
      </div>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <Skeleton className="aspect-square rounded-xl" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </div>
  );
}
