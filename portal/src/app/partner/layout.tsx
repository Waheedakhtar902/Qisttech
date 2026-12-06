import { PortalShell } from "@/components/portal-shell";

export default function PartnerLayout({ children }: LayoutProps<"/partner">) {
  return <PortalShell role="partner">{children}</PortalShell>;
}
