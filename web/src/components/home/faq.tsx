import {
  CONDITION_DESCRIPTIONS,
  CONDITION_LABELS,
  LATE_STAGES,
  PRODUCT_CONDITIONS,
  formatRupees,
} from "@qisttech/shared";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const fee7 = LATE_STAGES.find((s) => s.daysLate === 7)!.lateFeeTotal;
const fee15 = LATE_STAGES.find((s) => s.daysLate === 15)!.lateFeeTotal - fee7;

const faqs: { q: string; a: React.ReactNode }[] = [
  {
    q: "Who can sign up?",
    a: "Right now, university students in Lahore with a university email ending in .edu.pk. Sign-up for everyone else is coming soon.",
  },
  {
    q: "What documents do I need?",
    a: "Your CNIC (front and back), a selfie, your student ID card, and your phone and university email (we send a code to each). You also add a guarantor.",
  },
  {
    q: "Why do you need a guarantor?",
    a: "A parent or guardian we can contact only if a payment is more than 7 days late. We don't contact them otherwise.",
  },
  {
    q: "How do I pay each month?",
    a: "By bank transfer to QistTech, then upload the receipt in your account and we confirm it. We remind you 3 days before each due date and on the day.",
  },
  {
    q: "What happens if I pay late?",
    a: `A ${formatRupees(fee7)} late fee is added after 7 days, and ${formatRupees(fee15)} more after 15 days. At 7 days we also contact your guarantor. After 30 days unpaid, the account can't place new orders.`,
  },
  {
    q: "Is the product new or used?",
    a: (
      <>
        Both. Every listing shows its condition:
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {PRODUCT_CONDITIONS.map((c) => (
            <li key={c}>
              <strong>{CONDITION_LABELS[c]}:</strong> {CONDITION_DESCRIPTIONS[c]}
            </li>
          ))}
        </ul>
      </>
    ),
  },
  { q: "Where do you deliver?", a: "Anywhere in Lahore, for now. More cities later." },
  {
    q: "What if the product is faulty?",
    a: "Our team checks every item before delivery, and the shop's warranty covers hardware faults. If it doesn't match the listing, tell us within 48 hours of delivery.",
  },
];

function FaqColumn({ items, defaultOpen }: { items: typeof faqs; defaultOpen?: string }) {
  return (
    <Accordion type="single" collapsible defaultValue={defaultOpen} className="flex flex-col gap-2">
      {items.map((f) => (
        <AccordionItem key={f.q} value={f.q} className="rounded-lg border bg-card px-4 last:border-b">
          <AccordionTrigger className="text-left font-semibold hover:no-underline">{f.q}</AccordionTrigger>
          <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr_1.4fr]">
        <div className="flex flex-col gap-2 rounded-xl bg-secondary/60 p-6">
          <h2 id="faq-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
            Frequently asked questions
          </h2>
          <p className="text-muted-foreground">Quick answers to common questions.</p>
        </div>
        <FaqColumn items={faqs.slice(0, 4)} />
        <FaqColumn items={faqs.slice(4)} defaultOpen={faqs[4]!.q} />
      </div>
    </section>
  );
}
