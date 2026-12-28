"use client";

import { ChevronDown, Menu } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { logout } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";

const browse = [
  { href: "/products?category=laptop", label: "Laptops" },
  { href: "/products?category=phone", label: "Phones" },
  { href: "/products?category=tablet", label: "Tablets" },
];

const pages = [
  { href: "/about", label: "About us" },
  { href: "/contact", label: "Contact" },
  { href: "/terms", label: "Terms" },
];

export function Logo() {
  return (
    <Link href="/" className="text-2xl font-bold tracking-tight" aria-label="QistTech home">
      Qist<span className="text-primary">Tech</span>
    </Link>
  );
}

export function SiteHeader() {
  const { status, session } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const signedIn = status === "authenticated" && !!session;

  async function signOut() {
    setOpen(false);
    await logout();
    router.push("/");
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="font-medium">
                Browse <ChevronDown aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-44">
              {browse.map((b) => (
                <DropdownMenuItem key={b.href} asChild>
                  <Link href={b.href}>{b.label}</Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/products">All products</Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {pages.map((p) => (
            <Button key={p.href} variant="ghost" className="font-medium" asChild>
              <Link href={p.href}>{p.label}</Link>
            </Button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {signedIn ? (
            <>
              <Button variant="ghost" className="hidden sm:inline-flex" asChild>
                <Link href="/orders">My orders</Link>
              </Button>
              <Button variant="ghost" className="hidden sm:inline-flex" asChild>
                <Link href="/payments">Payments</Link>
              </Button>
              <Button variant="outline" className="hidden sm:inline-flex" asChild>
                <Link href="/account">My account</Link>
              </Button>
              <Button variant="ghost" className="hidden sm:inline-flex" onClick={() => void signOut()}>
                Sign out
              </Button>
            </>
          ) : status === "anonymous" ? (
            <>
              <Button variant="outline" className="hidden sm:inline-flex" asChild>
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild>
                <Link href="/signup">Sign up</Link>
              </Button>
            </>
          ) : null}

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle className="text-left">Menu</SheetTitle>
              </SheetHeader>
              <nav aria-label="Mobile" className="flex flex-col gap-1 px-4">
                <MobileLink href="/products" onClick={() => setOpen(false)}>
                  All products
                </MobileLink>
                {browse.map((b) => (
                  <MobileLink key={b.href} href={b.href} onClick={() => setOpen(false)} indent>
                    {b.label}
                  </MobileLink>
                ))}
                {pages.map((p) => (
                  <MobileLink key={p.href} href={p.href} onClick={() => setOpen(false)}>
                    {p.label}
                  </MobileLink>
                ))}
                <div className="my-2 border-t" />
                {signedIn ? (
                  <>
                    <MobileLink href="/orders" onClick={() => setOpen(false)}>
                      My orders
                    </MobileLink>
                    <MobileLink href="/payments" onClick={() => setOpen(false)}>
                      Payments
                    </MobileLink>
                    <MobileLink href="/account" onClick={() => setOpen(false)}>
                      My account
                    </MobileLink>
                    <button type="button" onClick={() => void signOut()} className="flex h-11 items-center rounded-md px-3 text-left font-medium hover:bg-accent">
                      Sign out
                    </button>
                  </>
                ) : (
                  <MobileLink href="/login" onClick={() => setOpen(false)}>
                    Sign in
                  </MobileLink>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

function MobileLink({ href, onClick, indent, children }: { href: string; onClick: () => void; indent?: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} onClick={onClick} className={`flex h-11 items-center rounded-md px-3 font-medium hover:bg-accent ${indent ? "pl-6 text-muted-foreground" : ""}`}>
      {children}
    </Link>
  );
}
