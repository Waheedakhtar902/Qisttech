"use client";

import Link from "next/link";
import { AuthShell, SignupSteps } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/signup-form";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGeneralSignupEnabled } from "@/lib/use-signup-config";

export default function GeneralSignupPage() {
  const enabled = useGeneralSignupEnabled();

  return (
    <AuthShell
      wide
      title="Sign up"
      subtitle={enabled === false ? undefined : "Next, you'll verify your phone and upload your CNIC and a selfie."}
    >
      {enabled === null ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : enabled ? (
        <>
          <SignupSteps current={1} />
          <SignupForm kind="general" />
        </>
      ) : (
        <div className="flex flex-col items-start gap-4 rounded-2xl border bg-card p-6">
          <p className="font-semibold">QistTech is open to university students for now.</p>
          <p className="text-sm text-muted-foreground">Sign-up for everyone else is coming soon.</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/signup/student">Sign up as a student</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/contact">Ask us to let you know</Link>
            </Button>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
