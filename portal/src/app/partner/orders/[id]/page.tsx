import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { PartnerOrderView } from "./partner-order-view";

// Reads the [id] param on the client, so it sits inside Suspense (Cache Components).
export default function PartnerOrderPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <PartnerOrderView />
    </Suspense>
  );
}
