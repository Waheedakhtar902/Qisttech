import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in — QistTech" };

export default function LoginPage() {
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to see your monthly plans, orders and payments.">
      {/* LoginForm reads ?next=, so it must sit inside Suspense (Cache Components). */}
      <Suspense fallback={<Skeleton className="h-72" />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
