"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { loginSchema, type AuthSession } from "@qisttech/shared";
import { PasswordField } from "@/components/password-field";
import { TextField } from "@/components/text-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldGroup, FieldSeparator } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage, unwrap } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";

/** Only allow redirects to paths on this site. */
function safeNext(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/account";
}

export function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [error, setError] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", app: "web" as const },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const session = await unwrap<AuthSession>(api.post("/auth/login", values));
      useAuth.getState().setSession(session);
      router.push(next);
    } catch (err) {
      setError(errorMessage(err));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <FieldGroup>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <TextField id="email" label="Email" type="email" autoComplete="email" placeholder="you@example.com" className="h-11" error={errors.email} {...form.register("email")} />
        <PasswordField
          id="password"
          label="Password"
          autoComplete="current-password"
          className="h-11 pr-11"
          error={errors.password}
          labelAside={
            <Link href="/contact" className="text-sm text-primary underline-offset-4 hover:underline">
              Forgot password?
            </Link>
          }
          {...form.register("password")}
        />
        <Button type="submit" size="lg" className="h-11 text-base" disabled={isSubmitting}>
          {isSubmitting ? <Spinner /> : null}
          Sign in
          {!isSubmitting && <ArrowRight aria-hidden />}
        </Button>
        <FieldSeparator>New to QistTech?</FieldSeparator>
        <Button variant="outline" size="lg" className="h-11 text-base" asChild>
          <Link href="/signup">Create an account</Link>
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Partner shop or QistTech team? Use the{" "}
          <a href={process.env.NEXT_PUBLIC_PORTAL_URL ?? "http://localhost:3001"} className="font-medium text-foreground underline underline-offset-4">
            partner portal
          </a>
          .
        </p>
      </FieldGroup>
    </form>
  );
}
