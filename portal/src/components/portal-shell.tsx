"use client";

import { ChevronsUpDown, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Fragment, Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import type { AdminSummary, PartnerStats, Role } from "@qisttech/shared";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Spinner } from "@/components/ui/spinner";
import { api, logout, unwrap } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";
import { homeForRole } from "@/lib/home-for-role";
import { SEGMENT_LABELS, navFor, type Counts, type NavItem } from "./portal-nav";

/**
 * Layout for /admin and /partner: collapsible sidebar, top bar, centered content.
 * Renders only for the given role; anyone else is redirected (the API enforces roles too).
 */
export function PortalShell({ role, children }: { role: Role; children: ReactNode }) {
  const router = useRouter();
  const { status, session } = useAuth();
  const allowed = status === "authenticated" && session?.user.role === role;
  const [counts, setCounts] = useState<Counts>({});

  useEffect(() => {
    if (status === "anonymous") router.replace("/login");
    else if (status === "authenticated" && session && session.user.role !== role) router.replace(homeForRole(session.user.role));
  }, [status, session, role, router]);

  // Badge counts; refreshed on every navigation (the route is passed in) so they follow the work being done.
  const refreshCounts = useCallback((_route: string) => {
    const request =
      role === "admin" ? unwrap<AdminSummary>(api.get("/admin/summary")) : unwrap<PartnerStats>(api.get("/partner/stats"));
    request.then(setCounts).catch(() => undefined);
  }, [role]);

  if (!allowed || !session) {
    return (
      <main className="flex min-h-svh flex-1 items-center justify-center">
        <Spinner className="size-6" />
        <span className="sr-only">Loading</span>
      </main>
    );
  }

  const user = session.user;
  const initials = user.fullName
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  async function signOut() {
    await logout();
    router.replace("/login");
  }

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <Link href={homeForRole(role)} className="flex h-12 items-center gap-2 rounded-md px-1 text-sidebar-foreground">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground">
              QT
            </span>
            <span className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
              <span className="font-bold tracking-tight">
                Qist<span className="text-sidebar-primary">Tech</span>
              </span>
              <span className="text-xs text-sidebar-foreground/70">{role === "admin" ? "Admin portal" : "Partner portal"}</span>
            </span>
          </Link>
        </SidebarHeader>

        <SidebarContent>
          <Suspense fallback={<NavSections role={role} counts={counts} pathname={null} search={null} />}>
            <ActiveNav role={role} counts={counts} onNavigate={refreshCounts} />
          </Suspense>
        </SidebarContent>

        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <SidebarMenuButton size="lg" tooltip={user.fullName} className="data-[state=open]:bg-sidebar-accent">
                    <Avatar className="size-8 rounded-lg">
                      <AvatarFallback className="rounded-lg bg-sidebar-accent text-sidebar-accent-foreground">{initials}</AvatarFallback>
                    </Avatar>
                    <span className="flex min-w-0 flex-col text-left leading-tight">
                      <span className="truncate font-medium">{user.fullName}</span>
                      <span className="truncate text-xs text-sidebar-foreground/70">{user.email}</span>
                    </span>
                    <ChevronsUpDown className="ml-auto size-4" aria-hidden />
                  </SidebarMenuButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="right" align="end" className="w-56">
                  <UserMenu name={user.fullName} email={user.email} role={role} onSignOut={() => void signOut()} />
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset className="bg-muted/40">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b bg-card/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/80 md:px-6">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="h-5" />
          <Suspense fallback={<span className="text-sm text-muted-foreground">QistTech</span>}>
            <PageBreadcrumb />
          </Suspense>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground sm:inline">
              {role === "admin" ? "Admin" : "Partner"}
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className="rounded-full focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none" aria-label="Account menu">
                  <Avatar className="size-9">
                    <AvatarFallback className="bg-primary text-sm font-semibold text-primary-foreground">{initials}</AvatarFallback>
                  </Avatar>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <UserMenu name={user.fullName} email={user.email} role={role} onSignOut={() => void signOut()} />
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

function UserMenu({ name, email, role, onSignOut }: { name: string; email: string; role: Role; onSignOut: () => void }) {
  return (
    <>
      <DropdownMenuLabel className="flex flex-col">
        <span className="truncate">{name}</span>
        <span className="truncate text-xs font-normal text-muted-foreground">{email}</span>
        <span className="mt-1 text-xs font-normal text-muted-foreground">{role === "admin" ? "QistTech admin" : "Partner shop"}</span>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={onSignOut}>
        <LogOut /> Sign out
      </DropdownMenuItem>
    </>
  );
}

/** Reads the URL (needs Suspense), closes the phone drawer and refreshes badge counts on navigation. */
function ActiveNav({ role, counts, onNavigate }: { role: Role; counts: Counts; onNavigate: (route: string) => void }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const { setOpenMobile } = useSidebar();
  useEffect(() => {
    setOpenMobile(false);
    onNavigate(`${pathname}?${search}`);
  }, [pathname, search, setOpenMobile, onNavigate]);
  return <NavSections role={role} counts={counts} pathname={pathname} search={search} />;
}

function isActive(item: NavItem, pathname: string | null, search: string | null): boolean {
  if (pathname === null) return false;
  const [path = "", query = ""] = item.href.split("?");
  if (item.exact) return pathname === path && search === query;
  // "Orders" isn't active while its filtered view "Payments to check" (?view=payments) is.
  if (pathname === path && search && !query) return false;
  return pathname === path || pathname.startsWith(`${path}/`);
}

function NavSections({ role, counts, pathname, search }: { role: Role; counts: Counts; pathname: string | null; search: string | null }) {
  return navFor(role).map((section) => (
    <SidebarGroup key={section.label}>
      <SidebarGroupLabel className="text-sidebar-foreground/60">{section.label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {section.items.map((item) => {
            const Icon = item.icon;
            if (item.soon) {
              return (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    aria-disabled
                    tooltip={`${item.label} (coming soon)`}
                    className="cursor-default opacity-55 hover:bg-transparent hover:text-sidebar-foreground active:bg-transparent"
                  >
                    <Icon aria-hidden />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                  <SidebarMenuBadge className="rounded-full bg-sidebar-accent px-1.5 text-[10px] font-medium text-sidebar-foreground/80">Soon</SidebarMenuBadge>
                </SidebarMenuItem>
              );
            }
            const active = isActive(item, pathname, search);
            const badge = item.badge?.(counts);
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton asChild isActive={active} tooltip={item.label}>
                  <Link href={item.href} aria-current={active ? "page" : undefined}>
                    <Icon aria-hidden />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
                {badge ? (
                  <SidebarMenuBadge className="rounded-full bg-sidebar-primary px-1.5 text-xs font-semibold text-sidebar-primary-foreground">
                    {badge}
                    <span className="sr-only"> waiting</span>
                  </SidebarMenuBadge>
                ) : null}
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  ));
}

/** Admin › Orders › Details — built from the URL. */
function PageBreadcrumb() {
  const pathname = usePathname();
  const parts = pathname.split("/").filter(Boolean);
  const crumbs = parts.map((part, i) => ({
    href: i === 0 ? `/${part}/dashboard` : `/${parts.slice(0, i + 1).join("/")}`,
    label: SEGMENT_LABELS[part] ?? (/^[0-9a-f-]{36}$/i.test(part) ? "Details" : part),
  }));
  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((c, i) => (
          <Fragment key={`${i}-${c.href}`}>
            {/* The role crumb ("Admin") is hidden on phones, so the separator after it is too. */}
            {i > 0 && <BreadcrumbSeparator className={i === 1 ? "hidden md:block" : undefined} />}
            <BreadcrumbItem className={i === 0 ? "hidden md:inline-flex" : undefined}>
              {i === crumbs.length - 1 ? (
                <BreadcrumbPage className="font-medium">{c.label}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild>
                  <Link href={c.href}>{c.label}</Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
