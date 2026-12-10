import { describe, expect, it } from "vitest";
import { loginSchema, signupSchema } from "./schemas";

describe("authentication schemas", () => {
  it("normalizes a valid signup email", () => {
    const result = signupSchema.parse({
      name: "Ada Learner",
      email: "  ADA@example.com ",
      password: "learner123",
    });
    expect(result.email).toBe("ada@example.com");
  });

  it("rejects weak passwords", () => {
    expect(
      signupSchema.safeParse({
        name: "Ada Learner",
        email: "ada@example.com",
        password: "password",
      }).success,
    ).toBe(false);
  });

  it("requires an email and password for login", () => {
    expect(loginSchema.safeParse({ email: "", password: "" }).success).toBe(false);
  });
});
