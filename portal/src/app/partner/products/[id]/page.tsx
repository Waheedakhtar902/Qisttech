import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { EditProduct } from "./edit-product";

// EditProduct reads the [id] param on the client, so it sits inside Suspense (Cache Components).
export default function EditProductPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-4xl" />}>
      <EditProduct />
    </Suspense>
  );
}
