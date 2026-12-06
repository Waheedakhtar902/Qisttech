import { createClient } from "redis";
import { env } from "../config/env.js";

/**
 * Small key-value interface over Redis (production) or memory (development/tests).
 * Used for OTPs, refresh sessions and rate limits. See docs/database.md "Redis Usage".
 */
export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  /** Increments a counter, starting its TTL on first increment. Returns the new value and ms until reset. */
  incr(key: string, ttlSeconds: number): Promise<{ value: number; resetInMs: number }>;
  /** Deletes every key that starts with prefix. */
  delPrefix(prefix: string): Promise<void>;
}

export class MemoryStore implements KeyValueStore {
  private data = new Map<string, { value: string; expiresAt: number }>();

  private live(key: string) {
    const entry = this.data.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.data.delete(key);
      return undefined;
    }
    return entry;
  }

  async get(key: string) {
    return this.live(key)?.value ?? null;
  }

  async set(key: string, value: string, ttlSeconds: number) {
    this.data.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async del(key: string) {
    this.data.delete(key);
  }

  async incr(key: string, ttlSeconds: number) {
    const entry = this.live(key);
    if (entry) {
      entry.value = String(Number(entry.value) + 1);
      return { value: Number(entry.value), resetInMs: entry.expiresAt - Date.now() };
    }
    this.data.set(key, { value: "1", expiresAt: Date.now() + ttlSeconds * 1000 });
    return { value: 1, resetInMs: ttlSeconds * 1000 };
  }

  async delPrefix(prefix: string) {
    for (const key of this.data.keys()) if (key.startsWith(prefix)) this.data.delete(key);
  }

  clear() {
    this.data.clear();
  }
}

export class RedisStore implements KeyValueStore {
  private readonly client;

  constructor(url: string) {
    this.client = createClient({ url });
    this.client.on("error", (err) => console.error("Redis error:", err));
    void this.client.connect();
  }

  async get(key: string) {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds: number) {
    await this.client.set(key, value, { expiration: { type: "EX", value: ttlSeconds } });
  }

  async del(key: string) {
    await this.client.del(key);
  }

  async incr(key: string, ttlSeconds: number) {
    const value = await this.client.incr(key);
    if (value === 1) await this.client.expire(key, ttlSeconds);
    let ttl = await this.client.pTTL(key);
    if (ttl < 0) {
      // Key lost its TTL (e.g. crash between INCR and EXPIRE) — repair it.
      await this.client.expire(key, ttlSeconds);
      ttl = ttlSeconds * 1000;
    }
    return { value, resetInMs: ttl };
  }

  async delPrefix(prefix: string) {
    const keys: string[] = [];
    for await (const batch of this.client.scanIterator({ MATCH: `${prefix}*`, COUNT: 100 })) {
      keys.push(...batch);
    }
    if (keys.length) await this.client.del(keys);
  }
}

let store: KeyValueStore | undefined;

export function getKv(): KeyValueStore {
  if (!store) {
    if (env.REDIS_URL) {
      store = new RedisStore(env.REDIS_URL);
    } else {
      if (env.NODE_ENV === "development") {
        console.warn("REDIS_URL not set: using an in-memory store (sessions and codes reset on restart).");
      }
      store = new MemoryStore();
    }
  }
  return store;
}

/** Test hook: replace the store. */
export function setKv(next: KeyValueStore) {
  store = next;
}
