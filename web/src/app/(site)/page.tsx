import { Suspense } from "react";
import { Faq } from "@/components/home/faq";
import { FinalCta } from "@/components/home/final-cta";
import { Hero } from "@/components/home/hero";
import { HowItWorks } from "@/components/home/how-it-works";
import { LatestProducts, LatestProductsHeader, LatestProductsSkeleton } from "@/components/home/latest-products";
import { Pricing } from "@/components/home/pricing";
import { WhyQistTech } from "@/components/home/why-qisttech";

export const metadata = {
  title: "QistTech: laptops, phones and tablets on easy monthly payments",
  description:
    "Quality-checked laptops, phones and tablets in Lahore. Pay over 3 or 6 months with no credit card. Lower markup for university students.",
};

export default function HomePage() {
  return (
    <main>
      <Hero />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-16 px-4 py-14 sm:gap-20">
        <section aria-label="Fresh in the catalog" className="flex flex-col gap-6">
          <LatestProductsHeader />
          {/* The only live section: streams in from the API; everything else is static HTML. */}
          <Suspense fallback={<LatestProductsSkeleton />}>
            <LatestProducts />
          </Suspense>
        </section>
        <HowItWorks />
        <Pricing />
        <WhyQistTech />
        <Faq />
        <FinalCta />
      </div>
    </main>
  );
}
