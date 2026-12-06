import { describe, expect, it } from "vitest";
import { cnicSchema, phoneSchema, studentSignupSchema, universityEmailSchema } from "./schemas.js";

describe("phoneSchema", () => {
  it.each(["03001234567", "0300 1234567", "0300-1234567", "923001234567", "+923001234567", " +92 300 1234567 "])(
    "normalises %s",
    (input) => expect(phoneSchema.parse(input)).toBe("+923001234567"),
  );

  it.each(["0421234567", "+14155550100", "0300123456", "030012345678", "abc"])("rejects %s", (input) => {
    expect(phoneSchema.safeParse(input).success).toBe(false);
  });
});

describe("cnicSchema", () => {
  it("adds dashes", () => expect(cnicSchema.parse("3520212345671")).toBe("35202-1234567-1"));
  it("keeps dashed input", () => expect(cnicSchema.parse("35202-1234567-1")).toBe("35202-1234567-1"));
  it("rejects wrong length", () => expect(cnicSchema.safeParse("35202-123456-1").success).toBe(false));
});

describe("universityEmailSchema", () => {
  it("accepts .edu.pk and lowercases", () =>
    expect(universityEmailSchema.parse(" L201234@LHR.NU.EDU.PK ")).toBe("l201234@lhr.nu.edu.pk"));
  it("rejects personal email", () => expect(universityEmailSchema.safeParse("a@gmail.com").success).toBe(false));
});

describe("studentSignupSchema", () => {
  it("parses a full signup", () => {
    const r = studentSignupSchema.parse({
      fullName: "Ali Khan",
      email: "Ali@Example.com",
      phone: "0300 1234567",
      password: "correct horse",
      universityName: "FAST Lahore",
      universityEmail: "l201234@lhr.nu.edu.pk",
    });
    expect(r.email).toBe("ali@example.com");
    expect(r.phone).toBe("+923001234567");
  });

  it("rejects short passwords", () => {
    const r = studentSignupSchema.safeParse({
      fullName: "Ali Khan",
      email: "a@b.com",
      phone: "03001234567",
      password: "short",
      universityName: "FAST",
      universityEmail: "a@nu.edu.pk",
    });
    expect(r.success).toBe(false);
  });
});
