import type { ReactNode } from "react";

/** Title band for content pages (About, Contact, Terms). */
export function PageHero({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <section className="border-b bg-gradient-to-b from-secondary/60 to-background">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-12 sm:py-16">
        {eyebrow && <p className="text-sm font-semibold tracking-wide text-primary uppercase">{eyebrow}</p>}
        <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">{title}</h1>
        {children && <div className="max-w-2xl text-lg text-muted-foreground">{children}</div>}
      </div>
    </section>
  );
}
