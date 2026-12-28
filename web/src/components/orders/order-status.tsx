import { Check } from "lucide-react";
import { ORDER_FLOW, ORDER_STATUS_LABELS, type OrderStatus, type OrderTrackingEvent } from "@qisttech/shared";
import { cn } from "@/lib/utils";

const tone: Record<OrderStatus, string> = {
  pending: "bg-warning-muted text-warning",
  confirmed: "bg-secondary text-secondary-foreground",
  preparing: "bg-secondary text-secondary-foreground",
  ready_for_pickup: "bg-secondary text-secondary-foreground",
  in_transit: "bg-secondary text-secondary-foreground",
  delivered: "bg-success-muted text-success",
  completed: "bg-success-muted text-success",
  cancelled: "bg-destructive/10 text-destructive",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", tone[status])}>
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}

/** Vertical journey: done steps ticked with their time, the current step highlighted. */
export function OrderTimeline({ status, tracking }: { status: OrderStatus; tracking: OrderTrackingEvent[] }) {
  if (status === "cancelled") {
    const last = tracking.at(-1);
    return (
      <p className="rounded-lg bg-destructive/10 p-4 text-sm text-destructive">
        This order was cancelled{last?.notes ? `: ${last.notes}` : "."}
      </p>
    );
  }
  // Completed = delivered and fully paid, so every delivery step is done.
  const reached = ORDER_FLOW.indexOf(status === "completed" ? "delivered" : (status as (typeof ORDER_FLOW)[number]));
  return (
    <ol className="flex flex-col">
      {ORDER_FLOW.map((step, i) => {
        const done = i <= reached;
        const at = tracking.findLast((t) => t.status === step)?.at;
        return (
          <li key={step} className="relative flex gap-3 pb-5 last:pb-0">
            {i < ORDER_FLOW.length - 1 && (
              <span className={cn("absolute top-7 left-3.5 h-[calc(100%-1.5rem)] w-px", i < reached ? "bg-primary" : "bg-border")} aria-hidden />
            )}
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold",
                done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground",
                i === reached && "ring-4 ring-primary/15",
              )}
            >
              {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
            </span>
            <div className="flex flex-col pt-0.5">
              <span className={cn("text-sm font-medium", !done && "text-muted-foreground")}>
                {ORDER_STATUS_LABELS[step]}
                {i === reached && <span className="sr-only"> (current)</span>}
              </span>
              {at && <span className="text-xs text-muted-foreground">{new Date(at).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
