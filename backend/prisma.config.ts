import { defineConfig } from "prisma/config";

// Prisma 7 does not load env files automatically.
// The root .env.local is written by `neon env pull` and holds the Neon connection
// strings; it is loaded first so it wins (loadEnvFile never overrides a set value).
// backend/.env supplies everything else.
for (const file of ["../.env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // file missing — rely on the real environment
  }
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Migrations use Neon's direct (unpooled) connection; the app uses the pooled DATABASE_URL.
    // Empty is fine for `prisma generate`; migrate needs a real URL.
    url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "",
  },
});
