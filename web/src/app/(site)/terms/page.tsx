import Link from "next/link";
import type { ReactNode } from "react";
import {
  CONDITION_DESCRIPTIONS,
  CONDITION_LABELS,
  LATE_STAGES,
  MARKUP_PERCENTAGE,
  PENDING_ORDER_EXPIRY_HOURS,
  PRODUCT_CONDITIONS,
  SERVICE_FEE,
  formatRupees,
} from "@qisttech/shared";
import { PageHero } from "@/components/page-hero";
import { site } from "@/lib/site";

// NOTE: written from QistTech's business rules (docs/requirements.md, CLAUDE.md). Have a lawyer review it
// before launch (docs/risks.md, RISK-09). Amounts come from @qisttech/shared so they always match the system.

export const metadata = {
  title: "Terms & Conditions — QistTech",
  description: "The terms for buying on installments with QistTech: pricing, payments, late fees, delivery and returns.",
};

const fee7 = LATE_STAGES.find((s) => s.daysLate === 7)!.lateFeeTotal;
const fee15 = LATE_STAGES.find((s) => s.daysLate === 15)!.lateFeeTotal - fee7;

const sections: { id: string; title: string; body: ReactNode }[] = [
  {
    id: "about",
    title: "About these terms",
    body: (
      <>
        <p>
          QistTech is operated by {site.legalName} (&ldquo;QistTech&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;),
          based in {site.city}. These terms apply when you create an account, place an order or pay an installment.
          By creating an account you agree to them.
        </p>
        <p>
          QistTech sells products listed by partner shops on a deferred-payment basis: you pay the price in fixed
          monthly installments. It is not a loan, and no interest is charged beyond the markup and fee shown before you order.
        </p>
      </>
    ),
  },
  {
    id: "eligibility",
    title: "Who can use QistTech",
    body: (
      <ul>
        <li>You must hold a valid Pakistani CNIC and live in Lahore, where we deliver.</li>
        <li>At launch, accounts are open to university students with a university email ending in .edu.pk. We will open sign-up to everyone else later.</li>
        <li>You can have one account. Accounts are personal and can&apos;t be transferred.</li>
      </ul>
    ),
  },
  {
    id: "verification",
    title: "Your account and verification",
    body: (
      <>
        <p>Before you can order, we verify your identity by hand. You will be asked for:</p>
        <ul>
          <li>Your mobile number and, for students, your university email (we send a code to each).</li>
          <li>Photos of the front and back of your CNIC, a selfie, and for students your student ID card.</li>
          <li>Details of a guarantor (see below).</li>
        </ul>
        <p>
          The information must be true and your own. We usually decide within 24 hours and may refuse an account
          without giving every reason. Submitting false or edited documents ends your account permanently and may be
          reported to the authorities. Keep your password private; you are responsible for activity on your account.
        </p>
      </>
    ),
  },
  {
    id: "guarantor",
    title: "Your guarantor",
    body: (
      <p>
        Your guarantor is a parent, guardian or close relative who agrees to be contacted about your account. You
        confirm that they have agreed to this before you add them. We contact your guarantor only if a payment is{" "}
        {LATE_STAGES[1].daysLate} or more days late.
      </p>
    ),
  },
  {
    id: "pricing",
    title: "Prices and plans",
    body: (
      <>
        <p>Your total is calculated in one way, and shown in full before you order:</p>
        <ul>
          <li>
            Students: product price + {MARKUP_PERCENTAGE.student}% markup + {formatRupees(SERVICE_FEE)} service fee.
          </li>
          <li>
            Everyone else: product price + {MARKUP_PERCENTAGE.general}% markup + {formatRupees(SERVICE_FEE)} service fee.
          </li>
        </ul>
        <p>
          You choose a 3-month or 6-month plan. The total is divided into equal whole-rupee installments; the last
          installment absorbs any rounding difference. <strong>Your price is locked when you place your order</strong>{" "}
          and never changes afterwards, even if the shop later changes its price.
        </p>
      </>
    ),
  },
  {
    id: "orders",
    title: "Placing an order",
    body: (
      <ul>
        <li>Only verified customers who are not blacklisted can order.</li>
        <li>
          Your order is confirmed once your first installment is paid and the payment is confirmed by us. If the first
          installment isn&apos;t paid within {PENDING_ORDER_EXPIRY_HOURS} hours, the order is cancelled automatically.
        </li>
        <li>
          If a shop can&apos;t supply a confirmed order, we will tell you promptly, offer a similar product, or refund
          your first installment in full.
        </li>
      </ul>
    ),
  },
  {
    id: "payments",
    title: "Paying your installments",
    body: (
      <ul>
        <li>Installments are paid by bank transfer to QistTech&apos;s account. Upload the receipt in your account; we confirm it, usually the same working day.</li>
        <li>After your first installment, the remaining installments are due monthly from the date your order is confirmed.</li>
        <li>We send reminders 3 days before each due date and on the due date.</li>
        <li>Uploading a fake or edited receipt is fraud: we will close your account and may report it.</li>
      </ul>
    ),
  },
  {
    id: "late",
    title: "Late payments",
    body: (
      <>
        <p>If an installment isn&apos;t paid on time:</p>
        <ul>
          <li>After {LATE_STAGES[0].daysLate} days: we send a warning.</li>
          <li>
            After {LATE_STAGES[1].daysLate} days: a late fee of {formatRupees(fee7)} is added and we contact your guarantor.
          </li>
          <li>
            After {LATE_STAGES[2].daysLate} days: a further {formatRupees(fee15)} is added and we may send a formal legal notice.
          </li>
          <li>
            After {LATE_STAGES[3].daysLate} days: the installment is treated as defaulted and your account is blocked
            from new orders.
          </li>
        </ul>
        <p>Late fees are added to that installment. Everything you owe remains payable.</p>
      </>
    ),
  },
  {
    id: "delivery",
    title: "Delivery and quality checks",
    body: (
      <p>
        We deliver within Lahore. After your order is confirmed, the shop prepares the item and our team inspects it
        before it is delivered to you. Each listing shows the actual item and its condition grade:{" "}
        {PRODUCT_CONDITIONS.map((c, i) => (
          <span key={c}>
            {i > 0 && "; "}
            <strong>{CONDITION_LABELS[c]}</strong> ({CONDITION_DESCRIPTIONS[c].replace(/\.$/, "").toLowerCase()})
          </span>
        ))}
        .
      </p>
    ),
  },
  {
    id: "returns",
    title: "Returns and warranty",
    body: (
      <ul>
        <li>If the item you receive doesn&apos;t match its listing, tell us within 48 hours of delivery and we will arrange a replacement or refund.</li>
        <li>Hardware faults after delivery are covered by the partner shop&apos;s warranty, as stated on the listing. We help you claim it.</li>
        <li>Damage caused after delivery (drops, liquid, misuse) is not covered.</li>
      </ul>
    ),
  },
  {
    id: "privacy",
    title: "Your documents and privacy",
    body: (
      <p>
        Your CNIC, selfie and ID photos are stored privately and seen only by the QistTech verification team. Partner
        shops never see your personal details. We use your information to verify you, run your orders and payments, and
        recover money owed, and we don&apos;t sell it.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to these terms",
    body: (
      <p>
        We may update these terms. Changes never affect the price, plan or fees of an order you have already placed.
        We will tell you about important changes by email before they apply.
      </p>
    ),
  },
  {
    id: "law",
    title: "Governing law and contact",
    body: (
      <p>
        These terms are governed by the laws of Pakistan. Questions or complaints: email {site.supportEmail} or use our{" "}
        <Link href="/contact">contact page</Link>.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <main>
      <PageHero eyebrow="Legal" title="Terms & Conditions">
        <p>Last updated: {site.termsUpdated}. Plain-language terms for buying on installments with QistTech.</p>
      </PageHero>

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 lg:grid-cols-[220px_1fr]">
        <nav aria-label="On this page" className="lg:sticky lg:top-24 lg:self-start">
          <p className="mb-3 text-sm font-semibold">On this page</p>
          <ol className="flex flex-col gap-1.5 text-sm">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-muted-foreground hover:text-primary">
                  {i + 1}. {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="flex max-w-3xl flex-col gap-10">
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-24">
              <h2 className="mb-3 text-xl font-bold tracking-tight">
                {i + 1}. {s.title}
              </h2>
              <div className="flex flex-col gap-3 leading-relaxed text-muted-foreground [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_li]:pl-1 [&_strong]:text-foreground [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-5">
                {s.body}
              </div>
            </section>
          ))}
        </article>
      </div>
    </main>
  );
}
