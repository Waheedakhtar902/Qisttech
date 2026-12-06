"use client";

import { useEffect, useState } from "react";
import { api, unwrap } from "./api";

/** Whether general-public signup is open (GENERAL_SIGNUP_ENABLED on the API). null while loading. */
export function useGeneralSignupEnabled(): boolean | null {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    unwrap<{ generalSignupEnabled: boolean }>(api.get("/auth/config"))
      .then((c) => setEnabled(c.generalSignupEnabled))
      .catch(() => setEnabled(false));
  }, []);
  return enabled;
}
