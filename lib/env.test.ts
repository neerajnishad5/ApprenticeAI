import { describe, expect, it } from "vitest";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  GEMINI_API_KEY: z.string().optional(),
});

describe("environment validation", () => {
  it("uses safe development defaults", () => {
    expect(envSchema.parse({}).NODE_ENV).toBe("development");
  });

  it("rejects an invalid application URL", () => {
    expect(() => envSchema.parse({ APP_URL: "not-a-url" })).toThrow();
  });
});
