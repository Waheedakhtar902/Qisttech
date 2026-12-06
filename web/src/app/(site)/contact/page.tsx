import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { ContactForm } from "@/components/contact-form";
import { PageHero } from "@/components/page-hero";
import { site } from "@/lib/site";

export const metadata = {
  title: "Contact us — QistTech",
  description: "Questions about verification, orders or payments? Get in touch with the QistTech team in Lahore.",
};

const channels = [
  { icon: MessageCircle, label: "WhatsApp", value: site.whatsapp, note: "Fastest for quick questions" },
  { icon: Mail, label: "Email", value: site.supportEmail, note: "We reply within one working day" },
  { icon: Phone, label: "Phone", value: site.phone, note: site.hours },
  { icon: MapPin, label: "Office", value: site.address, note: "Visits by appointment" },
];

const quick = [
  { q: "Verification taking long?", a: "We review accounts within 24 hours. Check your account page for anything still missing." },
  { q: "Forgot your password?", a: "Send us a message from your account's email address and we'll help you reset it." },
  { q: "Want to sell on QistTech?", a: "Pick “Become a partner shop” as the topic and tell us about your shop." },
];

export default function ContactPage() {
  return (
    <main>
      <PageHero eyebrow="Contact" title="We're here to help">
        <p>Questions about your account, an order or a payment? Message us and a real person from our Lahore team will reply.</p>
      </PageHero>

      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-14 lg:grid-cols-[1fr_1.4fr]">
        <div className="flex flex-col gap-6">
          <ul className="flex flex-col gap-3">
            {channels.map(({ icon: Icon, label, value, note }) => (
              <li key={label} className="flex gap-4 rounded-2xl border bg-card p-5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                  <Icon className="size-5" aria-hidden />
                </span>
                <div className="flex min-w-0 flex-col">
                  <span className="text-sm text-muted-foreground">{label}</span>
                  <span className="font-semibold break-words">{value}</span>
                  <span className="text-sm text-muted-foreground">{note}</span>
                </div>
              </li>
            ))}
          </ul>

          <section aria-labelledby="quick-title" className="rounded-2xl bg-secondary/60 p-6">
            <h2 id="quick-title" className="mb-4 font-semibold">
              <Clock className="mr-2 inline size-4 text-primary" aria-hidden />
              Before you write
            </h2>
            <dl className="flex flex-col gap-4 text-sm">
              {quick.map(({ q, a }) => (
                <div key={q}>
                  <dt className="font-medium">{q}</dt>
                  <dd className="text-muted-foreground">{a}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm">
              More answers in our{" "}
              <Link href="/#faq" className="font-medium text-primary underline-offset-4 hover:underline">
                FAQ
              </Link>
              .
            </p>
          </section>
        </div>

        <ContactForm />
      </div>
    </main>
  );
}
