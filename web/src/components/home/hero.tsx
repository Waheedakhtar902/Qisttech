import { ArrowDown, ArrowRight, CreditCard, Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { HeroPlanCard } from "./hero-plan-card";

const trust = [
  { icon: CreditCard, label: "No credit card" },
  { icon: ShieldCheck, label: "Quality-checked" },
  { icon: Lock, label: "Price locked at order" },
];

export function Hero() {
  return (
    <section className="overflow-hidden bg-gradient-to-b from-secondary/50 to-background">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-14 px-4 py-14 sm:py-20 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div className="flex flex-col gap-6">
          <h1 className="text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl lg:text-6xl">
            Your next laptop, in easy <span className="text-primary">monthly payments.</span>
          </h1>
          <p className="max-w-xl text-lg text-muted-foreground">
            Quality-checked laptops, phones and tablets. Pay over 3 or 6 months. No credit card needed.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" className="h-12 px-6 text-base" asChild>
              <Link href="/products">
                Browse products <ArrowRight aria-hidden />
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="h-12 px-6 text-base" asChild>
              <Link href="#how-it-works">
                <ArrowDown aria-hidden /> How it works
              </Link>
            </Button>
          </div>
          <ul className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
            {trust.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2">
                <Icon className="size-5 text-primary" aria-hidden /> {label}
              </li>
            ))}
          </ul>
        </div>
        <HeroPlanCard />
      </div>
    </section>
  );
}
