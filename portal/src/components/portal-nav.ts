import {
  BarChart3,
  BadgeCheck,
  Ban,
  CalendarClock,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  Package,
  ShoppingBag,
  Store,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { AdminSummary, PartnerStats, Role } from "@qisttech/shared";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Count shown as a badge, read from the admin summary / partner stats. */
  badge?: (counts: Counts) => number | undefined;
  /** Planned for a later phase: shown, not clickable. */
  soon?: boolean;
  /** Match only this exact path for the active state (e.g. a filtered view of another page). */
  exact?: boolean;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

export type Counts = Partial<AdminSummary> & Partial<PartnerStats>;

const ADMIN: NavSection[] = [
  {
    label: "Overview",
    items: [{ href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Operations",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingBag, badge: (c) => (c.ordersNew ?? 0) + (c.ordersReadyForPickup ?? 0) },
      { href: "/admin/orders?view=payments", label: "Payments to check", icon: Wallet, badge: (c) => c.paymentsToReview, exact: true },
      { href: "/admin/verification", label: "Verification", icon: BadgeCheck, badge: (c) => c.verificationsPending },
      { href: "/admin/products", label: "Product approvals", icon: Package, badge: (c) => c.productsPending },
    ],
  },
  {
    label: "People",
    items: [
      { href: "/admin/customers", label: "Customers", icon: Users, soon: true },
      { href: "/admin/partners", label: "Partners", icon: Store, soon: true },
      { href: "/admin/blacklist", label: "Defaulters & blacklist", icon: Ban, soon: true },
    ],
  },
  {
    label: "Finance",
    items: [
      { href: "/admin/installments", label: "Installments", icon: CalendarClock, badge: (c) => c.installmentsOverdue },
      { href: "/admin/analytics", label: "Analytics", icon: BarChart3, soon: true },
      { href: "/admin/reports", label: "Reports (CSV)", icon: FileSpreadsheet, soon: true },
    ],
  },
];

const PARTNER: NavSection[] = [
  {
    label: "Overview",
    items: [{ href: "/partner/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Shop",
    items: [
      { href: "/partner/orders", label: "Orders", icon: ClipboardList, badge: (c) => c.ordersToPrepare },
      { href: "/partner/products", label: "Products", icon: Package, badge: (c) => c.rejected },
    ],
  },
];

export function navFor(role: Role): NavSection[] {
  return role === "admin" ? ADMIN : PARTNER;
}

/** Human page titles for the breadcrumb, by path segment. */
export const SEGMENT_LABELS: Record<string, string> = {
  admin: "Admin",
  partner: "Partner",
  dashboard: "Dashboard",
  orders: "Orders",
  installments: "Installments",
  verification: "Verification",
  products: "Products",
  new: "New product",
};
