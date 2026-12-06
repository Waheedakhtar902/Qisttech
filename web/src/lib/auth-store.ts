import { create } from "zustand";
import type { AuthSession } from "@qisttech/shared";

type Status = "loading" | "authenticated" | "anonymous";

interface AuthState {
  status: Status;
  session: AuthSession | null;
  setSession: (session: AuthSession) => void;
  clear: () => void;
}

/**
 * The access token lives only in memory (never localStorage). On page load the
 * AuthProvider restores it from the HttpOnly refresh cookie.
 */
export const useAuth = create<AuthState>((set) => ({
  status: "loading",
  session: null,
  setSession: (session) => set({ session, status: "authenticated" }),
  clear: () => set({ session: null, status: "anonymous" }),
}));
