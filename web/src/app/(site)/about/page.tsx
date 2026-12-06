import { ArrowRight, BadgeCheck, GraduationCap, HandCoins, Lock, Store, Truck } from "lucide-react";
import Link from "next/link";
import { MARKUP_PERCENTAGE, SERVICE_FEE, formatRupees } from "@qisttech/shared";
import { PageHero } from "@/components/page-hero";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "About us — QistTech",
  description: "QistTech helps students in Lahore buy quality-checked laptops, phones and tablets in 3 or 6 monthly payments.",
};

const values = [
  {
    icon: Lock,
    title: "Honest pricing",
    text: `One clear formula: the cash price, a ${MARKUP_PERCENTAGE.student}% markup for students (${MARKUP_PERCENTAGE.general}% for others) and a ${formatRupees(SERVICE_FEE)} service fee. Your total is fixed the day you order and never goes up.`,
  },
  {
    icon: BadgeCheck,
    title: "Quality you can trust",
    text: "Our team inspects every item before it's delivered. Listings show the actual item and its condition grade, and partner shops back it with their warranty.",
  },
  {
    icon: GraduationCap,
    title: "Built for students",
    text: "No credit card, no bank account, no credit history. We verify you by hand with your university details, so a student budget can still get a proper laptop.",
  },
];

const how = [
  { icon: Store, title: "Partner shops list products", text: "Trusted tech shops in Lahore list their stock on QistTech. We review every listing before it goes live." },
  { icon: HandCoins, title: "You pay over 3 or 6 months", text: "Pay the first installment to confirm your order, then the rest monthly by bank transfer." },
  { icon: Truck, title: "We check and deliver", text: "The shop prepares your item, our team quality-checks it, and we deliver it to you in Lahore." },
];

export default function AboutPage() {
  return (
    <main>
      <PageHero eyebrow="About us" title={<>Making good tech <span className="text-primary">affordable, month by month.</span></>}>
        <p>
          QistTech is a Buy Now Pay Later store for quality-checked laptops, phones and tablets, starting in Lahore and
          starting with university students.
        </p>
      </PageHero>

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-16 px-4 py-14 sm:gap-20">
        <section className="grid gap-8 lg:grid-cols-2 lg:items-center">
          <div className="flex flex-col gap-4">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Why we started</h2>
            <p className="leading-relaxed text-muted-foreground">
              A good laptop or phone is essential for studying, but paying Rs. 50,000 to Rs. 100,000 at once is out of
              reach for most students. Credit cards and bank loans usually need an income or a credit history students
              don&apos;t have.
            </p>
            <p className="leading-relaxed text-muted-foreground">
              QistTech splits the cost into 3 or 6 monthly payments, with every rupee shown upfront. No hidden interest,
              no surprises, and no credit card needed.
            </p>
          </div>
          <div className="rounded-2xl bg-secondary/70 p-6 sm:p-8">
            <p className="text-sm font-semibold tracking-wide text-primary uppercase">Where we are today</p>
            <ul className="mt-4 flex flex-col gap-3">
              {[
                "Launching in Lahore",
                "Open to university students first; everyone else soon",
                "Laptops, phones and tablets, new and graded used",
                "Every customer verified by our team, usually within 24 hours",
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <BadgeCheck className="size-5 shrink-0 text-primary" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="values-title">
          <h2 id="values-title" className="mb-6 text-2xl font-bold tracking-tight sm:text-3xl">
            What we stand for
          </h2>
          <ul className="grid gap-4 md:grid-cols-3">
            {values.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex flex-col gap-3 rounded-2xl border bg-card p-6">
                <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary">
                  <Icon className="size-5" aria-hidden />
                </span>
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="how-title">
          <h2 id="how-title" className="mb-6 text-2xl font-bold tracking-tight sm:text-3xl">
            How QistTech works
          </h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {how.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="flex gap-4 rounded-2xl border bg-card p-6">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {i + 1}
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="flex items-center gap-2 font-semibold">
                    <Icon className="size-4 text-primary" aria-hidden /> {title}
                  </h3>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-6 rounded-2xl border bg-card p-6 sm:p-8 md:grid-cols-[2fr_1fr] md:items-center">
          <div className="flex flex-col gap-2">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Run a tech shop in Lahore?</h2>
            <p className="text-muted-foreground">
              Partner with QistTech to reach students who want to buy on installments. You list your stock; we handle
              verification, payments and delivery.
            </p>
          </div>
          <Button size="lg" className="h-11 md:justify-self-end" asChild>
            <Link href="/contact">
              Become a partner <ArrowRight aria-hidden />
            </Link>
          </Button>
        </section>

        <section className="flex flex-col items-start gap-5 rounded-2xl bg-primary px-6 py-8 text-primary-foreground sm:flex-row sm:items-center sm:justify-between sm:px-10">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Ready to find your next device?</h2>
          <Button size="lg" variant="secondary" className="h-12 bg-card px-6 text-base text-foreground hover:bg-card/90" asChild>
            <Link href="/products">Browse products</Link>
          </Button>
        </section>
      </div>
    </main>
  );
}
