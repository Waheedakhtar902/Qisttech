"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, type FieldErrors, type Path } from "react-hook-form";
import { generalSignupSchema, studentSignupSchema, type AuthSession, type StudentSignupInput } from "@qisttech/shared";
import { PasswordField } from "@/components/password-field";
import { TextField } from "@/components/text-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { api, errorField, errorMessage, unwrap } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";

type Kind = "student" | "general";

// One form type for both flows; the general flow simply doesn't render or send the student fields.
type Values = StudentSignupInput;

const empty: Values = {
  fullName: "",
  email: "",
  phone: "",
  password: "",
  universityName: "",
  universityEmail: "",
  program: "",
  semester: "",
};

export function SignupForm({ kind }: { kind: Kind }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [agreeError, setAgreeError] = useState<string | null>(null);
  const schema = kind === "student" ? studentSignupSchema : generalSignupSchema;
  const form = useForm<Values>({
    // The general schema validates a subset of the same fields.
    resolver: zodResolver(schema as typeof studentSignupSchema),
    defaultValues: empty,
  });
  const { isSubmitting } = form.formState;
  const errors = form.formState.errors as FieldErrors<Values>;

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    if (!agreed) {
      setAgreeError("Please accept the terms to continue");
      return;
    }
    const endpoint = kind === "student" ? "/auth/signup/student" : "/auth/signup/customer";
    try {
      const session = await unwrap<AuthSession>(api.post(endpoint, values));
      useAuth.getState().setSession(session);
      router.push("/account");
    } catch (err) {
      const field = errorField(err);
      if (field && field in empty) {
        form.setError(field as Path<Values>, { message: errorMessage(err) });
      } else {
        setError(errorMessage(err));
      }
    }
  });

  const section = "rounded-2xl border bg-card p-5 sm:p-6";

  return (
    <form onSubmit={onSubmit} noValidate>
      <FieldGroup>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <FieldSet className={section}>
          <FieldLegend>About you</FieldLegend>
          <FieldGroup>
            <TextField id="fullName" label="Full name (as on your CNIC)" autoComplete="name" className="h-11" error={errors.fullName} {...form.register("fullName")} />
            <TextField id="email" label="Email" type="email" autoComplete="email" placeholder="you@example.com" className="h-11" error={errors.email} {...form.register("email")} />
            <TextField
              id="phone"
              label="Mobile number"
              type="tel"
              autoComplete="tel"
              placeholder="0300 1234567"
              description="We'll text you a 6-digit code to confirm it."
              className="h-11"
              error={errors.phone}
              {...form.register("phone")}
            />
            <PasswordField
              id="password"
              label="Password"
              autoComplete="new-password"
              description="At least 8 characters."
              className="h-11 pr-11"
              error={errors.password}
              {...form.register("password")}
            />
          </FieldGroup>
        </FieldSet>

        {kind === "student" && (
          <FieldSet className={section}>
            <FieldLegend>Your university</FieldLegend>
            <FieldGroup>
              <TextField id="universityName" label="University" placeholder="e.g. University of the Punjab" className="h-11" error={errors.universityName} {...form.register("universityName")} />
              <TextField
                id="universityEmail"
                label="University email"
                type="email"
                placeholder="you@university.edu.pk"
                description="Must end in .edu.pk. We'll email you a code."
                className="h-11"
                error={errors.universityEmail}
                {...form.register("universityEmail")}
              />
              <div className="grid grid-cols-2 gap-4">
                <TextField id="program" label="Program (optional)" placeholder="BS Computer Science" className="h-11" error={errors.program} {...form.register("program")} />
                <TextField id="semester" label="Semester (optional)" placeholder="5" className="h-11" error={errors.semester} {...form.register("semester")} />
              </div>
            </FieldGroup>
          </FieldSet>
        )}

        <Field data-invalid={!!agreeError} orientation="horizontal" className="items-start">
          <input
            id="agree"
            type="checkbox"
            checked={agreed}
            onChange={(e) => {
              setAgreed(e.target.checked);
              setAgreeError(null);
            }}
            aria-invalid={!!agreeError}
            className="mt-0.5 size-5 shrink-0 accent-primary"
          />
          <div className="flex flex-col gap-1">
            <FieldLabel htmlFor="agree" className="font-normal">
              <span>
                I agree to the{" "}
                <Link href="/terms" target="_blank" className="font-medium text-primary underline underline-offset-4">
                  Terms &amp; Conditions
                </Link>
                , including the late-payment fees and that QistTech may contact my guarantor.
              </span>
            </FieldLabel>
            <FieldError>{agreeError}</FieldError>
          </div>
        </Field>

        <Button type="submit" size="lg" className="h-11 text-base" disabled={isSubmitting}>
          {isSubmitting && <Spinner />}
          Create account
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      </FieldGroup>
    </form>
  );
}

