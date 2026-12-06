import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      NODE_ENV: "test",
      JWT_SECRET: "test-access-secret-at-least-32-characters-long",
      JWT_REFRESH_SECRET: "test-refresh-secret-at-least-32-characters-long",
      // Tests never touch Neon, Redis or third-party services.
      DATABASE_URL: "",
      DATABASE_URL_UNPOOLED: "",
      REDIS_URL: "",
      CLOUDINARY_CLOUD_NAME: "",
      RESEND_API_KEY: "",
      TWILIO_ACCOUNT_SID: "",
    },
    // Each test file starts its own in-memory Postgres; give it time on slow machines.
    hookTimeout: 60_000,
    testTimeout: 30_000,
  },
});
