import type { ApprovalStatus, Availability } from "@qisttech/shared";
import { cn } from "@/lib/utils";

const approvalStyles: Record<ApprovalStatus, { label: string; className: string }> = {
  pending: { label: "Waiting for review", className: "bg-warning-muted text-warning" },
  approved: { label: "Approved", className: "bg-success-muted text-success" },
  rejected: { label: "Changes needed", className: "bg-destructive/10 text-destructive" },
};

const pill = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap";

export function ApprovalBadge({ status }: { status: ApprovalStatus }) {
  const s = approvalStyles[status];
  return <span className={cn(pill, s.className)}>{s.label}</span>;
}

export function AvailabilityBadge({ availability }: { availability: Availability }) {
  return availability === "in_stock" ? (
    <span className={cn(pill, "bg-secondary text-secondary-foreground")}>In stock</span>
  ) : (
    <span className={cn(pill, "bg-muted text-muted-foreground")}>Out of stock</span>
  );
}
