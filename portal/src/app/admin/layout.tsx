import { PortalShell } from "@/components/portal-shell";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <PortalShell role="admin">{children}</PortalShell>;
}
