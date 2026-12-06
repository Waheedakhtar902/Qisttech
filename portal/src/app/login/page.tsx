"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { loginSchema, type AuthSession } from "@qisttech/shared";
import { TextField } from "@/components/text-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage, unwrap } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";
import { homeForRole } from "@/lib/home-for-role";

export default function LoginPage() {
  const router = useRouter();
  const { status, session } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", app: "portal" as const },
  });
  const { errors, isSubmitting } = form.formState;

  // Already signed in → straight to the dashboard (FR-40 / FR-57).
  useEffect(() => {
    if (status === "authenticated" && session) router.replace(homeForRole(session.user.role));
  }, [status, session, router]);

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const s = await unwrap<AuthSession>(api.post("/auth/login", values));
      useAuth.getState().setSession(s);
      router.replace(homeForRole(s.user.role));
    } catch (err) {
      setError(errorMessage(err));
    }
  });

  return (
    <main className="flex flex-1 items-center justify-center bg-muted/40 px-4 py-12">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">
            Qist<span className="text-primary">Tech</span> Portal
          </CardTitle>
          <CardDescription>For the QistTech team and partner shops.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} noValidate>
            <FieldGroup>
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <TextField id="email" label="Email" type="email" autoComplete="email" error={errors.email} {...form.register("email")} />
              <TextField
                id="password"
                label="Password"
                type="password"
                autoComplete="current-password"
                error={errors.password}
                {...form.register("password")}
              />
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Spinner />}
                Sign in
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
