import { describe, expect, it } from "vitest";
import { loadEnv } from "./env.js";

const secrets = { JWT_SECRET: "a".repeat(32), JWT_REFRESH_SECRET: "b".repeat(32) };

describe("loadEnv", () => {
  it("applies defaults in development", () => {
    const env = loadEnv({ ...secrets });
    expect(env.PORT).toBe(4000);
    expect(env.GENERAL_SIGNUP_ENABLED).toBe(false);
    expect(env.CORS_ORIGINS).toEqual(["http://localhost:3000", "http://localhost:3001"]);
  });

  it("treats empty strings as unset", () => {
    expect(loadEnv({ NODE_ENV: "test", JWT_SECRET: "" }).JWT_SECRET).toBeUndefined();
  });

  it("parses the general signup flag", () => {
    expect(loadEnv({ ...secrets, GENERAL_SIGNUP_ENABLED: "true" }).GENERAL_SIGNUP_ENABLED).toBe(true);
  });

  it("requires JWT secrets outside tests", () => {
    expect(() => loadEnv({})).toThrow(/JWT_SECRET is required/);
    expect(() => loadEnv({ NODE_ENV: "test" })).not.toThrow();
  });

  it("requires service keys in production", () => {
    expect(() => loadEnv({ NODE_ENV: "production" })).toThrow(/DATABASE_URL is required in production/);
  });
});
