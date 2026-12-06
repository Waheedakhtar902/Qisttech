import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderView } from "./order-view";

export const metadata = { title: "Your order — QistTech" };

// OrderView reads the [id] param on the client, so it sits inside Suspense (Cache Components).
export default function OrderPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
        <OrderView />
      </Suspense>
    </main>
  );
}
