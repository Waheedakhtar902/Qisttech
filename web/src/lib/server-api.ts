import type { ApiResponse } from "@qisttech/shared";

// Server components call the API directly. API_URL lets the server use an internal address in production.
const API_URL = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/v1";

/**
 * GET from the API on the server. Returns null on 404. Uncached: the API caches the catalog itself,
 * and these reads happen inside <Suspense> (Cache Components streams them per request).
 */
export async function serverGet<T>(path: string): Promise<T | null> {
  const res = await fetch(`${API_URL}${path}`, { cache: "no-store", headers: { Accept: "application/json" } });
  if (res.status === 404) return null;
  const body = (await res.json()) as ApiResponse<T>;
  if (!body.ok) throw new Error(`API ${res.status}: ${body.error.message}`);
  return body.data;
}
