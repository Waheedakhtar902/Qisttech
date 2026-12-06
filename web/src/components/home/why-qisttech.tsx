import { CreditCard, GraduationCap, Lock, ShieldCheck } from "lucide-react";
import { MARKUP_PERCENTAGE } from "@qisttech/shared";

const reasons = [
  { icon: ShieldCheck, title: "Quality-checked before delivery", text: "Our team inspects every item before it reaches you." },
  { icon: Lock, title: "Price locked forever", text: "The total you see when you order never goes up." },
  { icon: CreditCard, title: "No credit card or bank account", text: "Pay each month by bank transfer from anywhere." },
  {
    icon: GraduationCap,
    title: "Made for students",
    text: `A lower ${MARKUP_PERCENTAGE.student}% markup for university students.`,
  },
];

export function WhyQistTech() {
  return (
    <section aria-labelledby="why-title">
      <h2 id="why-title" className="mb-6 text-2xl font-bold tracking-tight sm:text-3xl">
        Why QistTech
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {reasons.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-4 rounded-xl border bg-card p-5">
            <Icon className="size-7 shrink-0 text-primary" strokeWidth={1.5} aria-hidden />
            <div className="flex flex-col gap-1">
              <h3 className="font-semibold leading-snug">{title}</h3>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
