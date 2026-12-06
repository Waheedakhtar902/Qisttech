import { ArrowLeft, BadgeCheck, CreditCard, Lock } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { calculateOrderPricing, formatRupees } from "@qisttech/shared";

const example = calculateOrderPricing(80_000, "student", 6);

const benefits = [
  { icon: CreditCard, text: "No credit card or bank account needed" },
  { icon: BadgeCheck, text: "Every item quality-checked before delivery" },
  { icon: Lock, text: "Your price is locked the day you order" },
];

/** Two-panel layout for sign-in and sign-up: brand panel (large screens) + form. */
export function AuthShell({ title, subtitle, children, wide }: { title: string; subtitle?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <main className="grid min-h-screen flex-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative hidden overflow-hidden bg-primary px-10 py-10 text-primary-foreground lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-between xl:px-14">
        {/* soft decorative shapes */}
        <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-primary-foreground/10" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -left-20 size-80 rounded-full bg-primary-foreground/5" aria-hidden />

        <div className="relative flex flex-col gap-6">
          <Link href="/" className="mb-6 self-start text-2xl font-bold tracking-tight" aria-label="QistTech home">
            Qist<span className="text-primary-foreground/75">Tech</span>
          </Link>
          <p className="text-3xl leading-tight font-bold tracking-tight">Laptops, phones and tablets in easy monthly payments.</p>
          <ul className="flex flex-col gap-3">
            {benefits.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-primary-foreground/90">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/15">
                  <Icon className="size-5" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative rounded-2xl bg-primary-foreground/10 p-5 ring-1 ring-primary-foreground/15">
          <p className="text-sm text-primary-foreground/80">Example: a {formatRupees(80_000)} laptop on the student plan</p>
          <p className="mt-1 text-3xl font-bold tabular-nums">
            {formatRupees(example.monthlyAmount)}
            <span className="text-base font-medium text-primary-foreground/80"> / month for 6 months</span>
          </p>
          <p className="mt-3 text-xs text-primary-foreground/70">Lahore · open to university students first</p>
        </div>
      </aside>

      <div className="flex flex-col">
        <div className="flex h-16 items-center justify-between px-4 sm:px-8">
          <Link href="/" className="text-2xl font-bold tracking-tight lg:invisible" aria-label="QistTech home">
            Qist<span className="text-primary">Tech</span>
          </Link>
          <Link href="/" className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" aria-hidden /> Back to home
          </Link>
        </div>
        <div className="flex flex-1 items-start justify-center px-4 pt-4 pb-12 sm:pt-8 lg:items-center lg:pb-16">
        <div className={wide ? "w-full max-w-xl" : "w-full max-w-md"}>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1.5 text-muted-foreground">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
        </div>
      </div>
    </main>
  );
}

/** "Step 1 of 2" indicator for sign-up. */
export function SignupSteps({ current }: { current: 1 | 2 }) {
  const steps = ["Create account", "Verify identity"];
  return (
    <ol className="mb-8 flex items-center gap-3 text-sm" aria-label="Sign-up steps">
      {steps.map((label, i) => {
        const n = i + 1;
        const state = n < current ? "done" : n === current ? "current" : "next";
        return (
          <li key={label} className="flex items-center gap-3" aria-current={state === "current" ? "step" : undefined}>
            {i > 0 && <span className="h-px w-8 bg-border" aria-hidden />}
            <span
              className={
                state === "next"
                  ? "flex size-7 items-center justify-center rounded-full border text-muted-foreground"
                  : "flex size-7 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground"
              }
            >
              {n}
            </span>
            <span className={state === "next" ? "text-muted-foreground" : "font-medium"}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
