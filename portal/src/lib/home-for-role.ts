import type { Role } from "@qisttech/shared";

/** Where each portal role lands after signing in. */
export function homeForRole(role: Role): string {
  return role === "admin" ? "/admin/dashboard" : "/partner/dashboard";
}
