import { ChevronRight, CreditCard, Mail, ShieldCheck, Truck } from "lucide-react";

const steps = [
  { icon: Mail, text: "Sign up with your university email." },
  { icon: ShieldCheck, text: "Get verified (CNIC, student ID, selfie, guarantor). Usually within 24 hours." },
  { icon: CreditCard, text: "Pick a product and a 3 or 6 month plan, then pay the first installment by bank transfer." },
  { icon: Truck, text: "We quality-check it and deliver in Lahore. Pay the rest monthly." },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20">
      <h2 className="mb-8 text-2xl font-bold tracking-tight sm:text-3xl">How it works</h2>
      <ol className="grid gap-8 md:grid-cols-4 md:gap-4">
        {steps.map(({ icon: Icon, text }, i) => (
          <li key={text} className="relative flex gap-4 md:flex-col md:pr-8">
            <div className="flex shrink-0 items-center gap-3">
              <span className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                {i + 1}
              </span>
              <Icon className="size-8 text-primary" strokeWidth={1.5} aria-hidden />
            </div>
            <p className="text-[15px] leading-relaxed">{text}</p>
            {i < steps.length - 1 && (
              <ChevronRight className="absolute top-1 right-0 hidden size-5 text-muted-foreground md:block" aria-hidden />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
