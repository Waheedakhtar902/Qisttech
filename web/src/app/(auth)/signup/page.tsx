"use client";

import { ArrowRight, Check, GraduationCap, User } from "lucide-react";
import Link from "next/link";
import { MARKUP_PERCENTAGE } from "@qisttech/shared";
import { AuthShell } from "@/components/auth/auth-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { useGeneralSignupEnabled } from "@/lib/use-signup-config";
import { cn } from "@/lib/utils";

const optionClass =
  "group flex flex-col gap-4 rounded-2xl border-2 bg-card p-5 transition-colors hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

export default function SignupChooserPage() {
  const generalEnabled = useGeneralSignupEnabled();

  return (
    <AuthShell
      wide
      title="Create your account"
      subtitle="Choose how you'll use QistTech. It takes about 5 minutes, and verification is usually done within 24 hours."
    >
      <div className="flex flex-col gap-4">
        <Link href="/signup/student" className={cn(optionClass, "border-primary/40")}>
          <Option
            icon={GraduationCap}
            title="I'm a university student"
            badge="Recommended"
            markup={MARKUP_PERCENTAGE.student}
            needs={["University email (.edu.pk)", "Student ID card", "CNIC and a selfie", "A parent or guardian as guarantor"]}
          />
        </Link>

        {generalEnabled === null ? (
          <Skeleton className="h-44 rounded-2xl" />
        ) : generalEnabled ? (
          <Link href="/signup/general" className={optionClass}>
            <Option
              icon={User}
              title="Everyone else"
              markup={MARKUP_PERCENTAGE.general}
              needs={["CNIC and a selfie", "Mobile number", "A guarantor"]}
            />
          </Link>
        ) : (
          <div className="flex items-start gap-4 rounded-2xl border border-dashed p-5">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <User className="size-5" aria-hidden />
            </span>
            <div>
              <p className="font-semibold">Not a student?</p>
              <p className="text-sm text-muted-foreground">
                Sign-up for everyone else is coming soon.{" "}
                <Link href="/contact" className="font-medium text-primary underline-offset-4 hover:underline">
                  Ask us to let you know
                </Link>
                .
              </p>
            </div>
          </div>
        )}

        <p className="pt-2 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

function Option({
  icon: Icon,
  title,
  badge,
  markup,
  needs,
}: {
  icon: typeof User;
  title: string;
  badge?: string;
  markup: number;
  needs: string[];
}) {
  return (
    <>
      <div className="flex items-start gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-semibold">{title}</span>
            {badge && <span className="rounded-full bg-highlight px-2 py-0.5 text-xs font-semibold text-highlight-foreground">{badge}</span>}
          </div>
          <span className="text-sm text-muted-foreground">{markup}% markup + Rs. 1,500 service fee</span>
        </div>
        <ArrowRight className="mt-1 size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
      </div>
      <div className="border-t pt-3">
        <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">You&apos;ll need</p>
        <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
          {needs.map((n) => (
            <li key={n} className="flex items-center gap-2">
              <Check className="size-4 shrink-0 text-success" aria-hidden /> {n}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
