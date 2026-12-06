import { Mail, MapPin, MessageCircle } from "lucide-react";
import Link from "next/link";
import { site } from "@/lib/site";

const links = [
  { href: "/products", label: "Browse" },
  { href: "/about", label: "About us" },
  { href: "/contact", label: "Contact" },
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/#faq", label: "FAQ" },
  { href: "/signup", label: "Sign up" },
];

export function SiteFooter() {
  return (
    <footer className="border-t bg-card">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 md:grid-cols-[1.2fr_1fr_1fr_auto] md:items-start">
        <div className="flex flex-col gap-2">
          <Link href="/" className="text-2xl font-bold tracking-tight">
            Qist<span className="text-primary">Tech</span>
          </Link>
          <p className="text-sm text-muted-foreground">Buy Now Pay Later for quality-checked tech.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="text-muted-foreground hover:text-foreground">
              {l.label}
            </Link>
          ))}
        </nav>
        <ul className="flex flex-col gap-2 text-sm text-muted-foreground md:border-l md:pl-8">
          <li className="flex items-center gap-2">
            <MapPin className="size-4 text-primary" aria-hidden /> {site.city}
          </li>
          <li className="flex items-center gap-2">
            <Mail className="size-4 text-primary" aria-hidden /> {site.supportEmail}
          </li>
          <li className="flex items-center gap-2">
            <MessageCircle className="size-4 text-primary" aria-hidden /> {site.whatsapp}
          </li>
        </ul>
        <p className="text-sm text-muted-foreground">© QistTech</p>
      </div>
    </footer>
  );
}
