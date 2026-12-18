import { describe, expect, it } from "vitest";

import { createStaffSchema } from "./schema";

const valid = {
  name: "MEAS Sokha",
  email: "sokha.meas@example.com",
  role: "coordinator" as const,
  password: "password123",
};

const errorOf = (input: Partial<typeof valid>, field: keyof typeof valid) => {
  const result = createStaffSchema.safeParse({ ...valid, ...input });
  if (result.success) return undefined;
  return result.error.issues.find((i) => i.path[0] === field)?.message;
};

describe("createStaffSchema", () => {
  it("accepts and trims a complete staff account with either staff role", () => {
    expect(
      createStaffSchema.parse({
        ...valid,
        name: "  MEAS Sokha  ",
        email: "  sokha.meas@example.com  ",
      }),
    ).toMatchObject({ name: "MEAS Sokha", email: "sokha.meas@example.com", role: "coordinator" });
    expect(createStaffSchema.safeParse({ ...valid, role: "admin" }).success).toBe(true);
  });

  it("rejects missing or over-long names", () => {
    expect(errorOf({ name: "  " }, "name")).toBe("nameRequired");
    expect(errorOf({ name: "x".repeat(101) }, "name")).toBe("nameTooLong");
  });

  it("rejects invalid emails", () => {
    expect(errorOf({ email: "not-an-email" }, "email")).toBe("emailInvalid");
    expect(errorOf({ email: "" }, "email")).toBe("emailInvalid");
  });

  it("only allows Coordinator or Admin roles", () => {
    expect(errorOf({ role: "student" as typeof valid.role }, "role")).toBe("roleInvalid");
    expect(errorOf({ role: "trainer" as typeof valid.role }, "role")).toBe("roleInvalid");
  });

  it("requires a password of 8 to 128 characters", () => {
    expect(errorOf({ password: "short" }, "password")).toBe("passwordTooShort");
    expect(errorOf({ password: "x".repeat(129) }, "password")).toBe("passwordTooLong");
    expect(createStaffSchema.safeParse({ ...valid, password: "x".repeat(128) }).success).toBe(true);
  });
});
