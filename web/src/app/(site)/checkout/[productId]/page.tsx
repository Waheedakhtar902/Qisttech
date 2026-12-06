import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkout } from "./checkout";

export const metadata = { title: "Checkout — QistTech" };

// Checkout reads the product id and ?plan= on the client, so it sits inside Suspense (Cache Components).
export default function CheckoutPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <Suspense fallback={<Skeleton className="h-[32rem] rounded-2xl" />}>
        <Checkout />
      </Suspense>
    </main>
  );
}
