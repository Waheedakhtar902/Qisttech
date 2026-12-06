/**
 * Runs a throwaway local Postgres (PGlite) with every migration applied, for
 * trying the app without touching Neon.
 *
 *   pnpm --filter backend db:local            # in-memory, wiped on exit
 *   pnpm --filter backend db:local -- --dir .local-db   # keep data in a folder
 *
 * Then start the API against it (process env beats .env files):
 *   DATABASE_URL=postgresql://postgres@127.0.0.1:55432/postgres?sslmode=disable pnpm --filter backend dev
 */
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const { values } = parseArgs({ options: { dir: { type: "string" }, port: { type: "string", default: "55432" } } });
const port = Number(values.port);

const fresh = !values.dir || !existsSync(values.dir);
const db = new PGlite(values.dir);

if (fresh) {
  const migrationsDir = path.resolve(import.meta.dirname, "../../prisma/migrations");
  const dirs = (await readdir(migrationsDir, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .toSorted();
  for (const name of dirs) {
    await db.exec(await readFile(path.join(migrationsDir, name, "migration.sql"), "utf8"));
    console.info(`applied ${name}`);
  }
}

// The API's pg pool opens several connections; PGlite's socket server allows only 1 by default.
const server = new PGLiteSocketServer({ db, port, host: "127.0.0.1", maxConnections: 20 });
await server.start();
console.info(`Local Postgres ready: postgresql://postgres@127.0.0.1:${port}/postgres?sslmode=disable`);

const stop = async () => {
  await server.stop();
  await db.close();
  process.exit(0);
};
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
