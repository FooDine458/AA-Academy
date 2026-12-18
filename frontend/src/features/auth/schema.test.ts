import { describe, expect, it } from "vitest";

import { registerSchema, resetPasswordSchema, safeNext } from "./schema";

describe("safeNext", () => {
  it("keeps same-site paths", () => {
    expect(safeNext("/km/account")).toBe("/km/account");
    expect(safeNext("/enroll?course=AI-101")).toBe("/enroll?course=AI-101");
  });

  it("rejects other sites and empty values", () => {
    for (const bad of [
      "//evil.example",
      "/\\evil.example",
      "https://evil.example",
      "/\t/evil.example",
      "/\n/evil.example",
      "/\r\\evil.example",
      "//[",
      "",
      null,
    ]) {
      expect(safeNext(bad)).toBeNull();
    }
  });
});

const valid = {
  name: "SOK Malis",
  email: "malis@example.com",
  password: "longenough",
  confirm: "longenough",
  linkGuestEnrollments: false,
};

describe("registerSchema", () => {
  it("accepts a name, email and matching passwords", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("needs a password of at least 8 characters", () => {
    const r = registerSchema.safeParse({ ...valid, password: "short", confirm: "short" });
    expect(r.error?.issues[0].message).toBe("passwordTooShort");
  });
});

describe("password confirmation", () => {
  it("flags a register confirmation that does not match", () => {
    const r = registerSchema.safeParse({ ...valid, confirm: "different" });
    expect(r.error?.issues[0]).toMatchObject({ message: "passwordMismatch", path: ["confirm"] });
  });
});

describe("resetPasswordSchema", () => {
  it("flags a confirmation that does not match on the confirm field", () => {
    const r = resetPasswordSchema.safeParse({ password: "longenough", confirm: "different" });
    expect(r.error?.issues[0]).toMatchObject({ message: "passwordMismatch", path: ["confirm"] });
  });
});
