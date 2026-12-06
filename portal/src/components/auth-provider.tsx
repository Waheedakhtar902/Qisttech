"use client";

import { useEffect, type ReactNode } from "react";
import { refreshSession } from "@/lib/api";
import { useAuth } from "@/lib/auth-store";

/** Restores the session from the refresh cookie once, when the app loads. */
export function AuthProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    void refreshSession().then((session) => {
      if (session) useAuth.getState().setSession(session);
      else useAuth.getState().clear();
    });
  }, []);
  return children;
}
