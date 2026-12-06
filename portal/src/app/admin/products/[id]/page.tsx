import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductReview } from "./product-review";

// ProductReview reads the [id] param on the client, so it sits inside Suspense (Cache Components).
export default function AdminProductPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <ProductReview />
    </Suspense>
  );
}
