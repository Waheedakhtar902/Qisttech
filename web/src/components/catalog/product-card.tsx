import { CalendarDays } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CATEGORY_LABELS, CONDITION_LABELS, formatRupees, type CatalogProduct, type ProductCondition } from "@qisttech/shared";
import { cn } from "@/lib/utils";

const conditionStyle: Record<ProductCondition, string> = {
  new: "bg-highlight text-highlight-foreground",
  grade_a: "bg-highlight text-highlight-foreground",
  grade_b: "bg-warning-muted text-warning",
  grade_c: "bg-warning-muted text-warning",
};

export function ProductCard({ product, className }: { product: CatalogProduct; className?: string }) {
  return (
    <Link
      href={`/products/${product.id}`}
      className={cn(
        "group flex flex-col overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        className,
      )}
    >
      <div className="relative aspect-[4/3] bg-card">
        <Image
          src={product.image}
          alt={product.name}
          fill
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 70vw"
          className="object-contain p-4 transition-transform group-hover:scale-[1.03]"
        />
        <span className={cn("absolute top-3 right-3 rounded-full px-2.5 py-0.5 text-xs font-semibold", conditionStyle[product.condition])}>
          {CONDITION_LABELS[product.condition]}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 border-t px-4 py-3">
        <span className="text-xs text-muted-foreground">
          {CATEGORY_LABELS[product.category]}
          {product.brand ? ` · ${product.brand}` : ""}
        </span>
        <span className="line-clamp-2 font-semibold leading-snug">{product.name}</span>
        <span className="mt-auto pt-1 text-lg font-bold text-primary tabular-nums">{formatRupees(product.price)}</span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CalendarDays className="size-3.5" aria-hidden /> Pay over 3 or 6 months
        </span>
      </div>
    </Link>
  );
}
