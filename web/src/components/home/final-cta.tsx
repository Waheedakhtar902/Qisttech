import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function FinalCta() {
  return (
    <section className="flex flex-col items-start gap-5 rounded-2xl bg-primary px-6 py-8 text-primary-foreground sm:flex-row sm:items-center sm:justify-between sm:px-10">
      <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Ready when you are.</h2>
      <div className="flex flex-wrap items-center gap-4">
        <Button size="lg" variant="secondary" className="h-12 bg-card px-6 text-base text-foreground hover:bg-card/90" asChild>
          <Link href="/signup/student">Create student account</Link>
        </Button>
        <Link href="/products" className="flex items-center gap-1 font-semibold underline underline-offset-4 hover:no-underline">
          Browse products <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
