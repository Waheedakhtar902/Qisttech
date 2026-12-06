import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminOrderView } from "./admin-order-view";

// Reads the [id] param on the client, so it sits inside Suspense (Cache Components).
export default function AdminOrderPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <AdminOrderView />
    </Suspense>
  );
}
