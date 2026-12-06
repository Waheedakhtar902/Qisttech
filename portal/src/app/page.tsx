"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/lib/auth-store";
import { homeForRole } from "@/lib/home-for-role";

/** Sends signed-in users to their dashboard, everyone else to /login. */
export default function Home() {
  const router = useRouter();
  const { status, session } = useAuth();

  useEffect(() => {
    if (status === "authenticated" && session) router.replace(homeForRole(session.user.role));
    if (status === "anonymous") router.replace("/login");
  }, [status, session, router]);

  return (
    <main className="flex flex-1 items-center justify-center">
      <Spinner className="size-6" />
      <span className="sr-only">Loading</span>
    </main>
  );
}
