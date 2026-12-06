import { createHash } from "node:crypto";
import { getKv } from "./kv.js";

/**
 * Catalog cache (NFR-20). Entries live 10 minutes, keyed by a catalog version that every
 * product change bumps — so a change is visible immediately, without listing keys to delete.
 */
const TTL_SECONDS = 10 * 60;
const VERSION_KEY = "catalog:version";

async function version(): Promise<string> {
  return (await getKv().get(VERSION_KEY)) ?? "0";
}

/** Call after any change that can affect what the catalog shows. */
export async function invalidateCatalog(): Promise<void> {
  await getKv().incr(VERSION_KEY, 30 * 24 * 60 * 60);
}

export async function cached<T>(name: string, params: unknown, load: () => Promise<T>): Promise<T> {
  const hash = createHash("sha256").update(JSON.stringify(params)).digest("hex").slice(0, 32);
  const key = `catalog:v${await version()}:${name}:${hash}`;
  const kv = getKv();
  const hit = await kv.get(key);
  if (hit !== null) return JSON.parse(hit) as T;
  const value = await load();
  await kv.set(key, JSON.stringify(value), TTL_SECONDS);
  return value;
}
