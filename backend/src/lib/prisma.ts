import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { env } from "../config/env.js";

let client: PrismaClient | undefined;

/** Lazily creates the Prisma client so the API can boot without a database (e.g. health checks). */
export function getPrisma(): PrismaClient {
  if (!client) {
    if (!env.DATABASE_URL) {
      throw new Error("DATABASE_URL is not set");
    }
    client = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
  }
  return client;
}

/** Test hook: use a client connected to the test database. */
export function setPrisma(next: PrismaClient) {
  client = next;
}
