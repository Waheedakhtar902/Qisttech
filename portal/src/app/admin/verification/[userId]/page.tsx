import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { VerificationReview } from "./verification-review";

// The review reads the [userId] param on the client, so it sits inside Suspense (Cache Components).
export default function VerificationDetailPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <VerificationReview />
    </Suspense>
  );
}
