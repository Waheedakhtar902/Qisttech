import { PaymentHistory } from "./payment-history";

export const metadata = { title: "Payments — QistTech" };

export default function PaymentsPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Payments</h1>
        <p className="text-muted-foreground">Every payment you&apos;ve sent us, and what&apos;s due next.</p>
      </div>
      <PaymentHistory />
    </main>
  );
}
