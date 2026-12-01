import { describe, expect, it } from "vitest";
import { PASSWORD_MIN, validateEmail, validatePassword } from "../../src/lib/validation";

describe("validateEmail", () => {
  it.each(["a@x.com", "first.last@mail.example.org", "  a@x.com  ", "a+tag@x.co"])("accepts %j", (v) => {
    expect(validateEmail(v)).toBeNull();
  });

  it.each(["", "   "])("requires a value: %j", (v) => {
    expect(validateEmail(v)).toBe("err.email.required");
  });

  it.each(["a", "a@", "@x.com", "a@x", "a@@x.com", "a b@x.com", "a@x..com", "a@.com", "a@x.com."])(
    "rejects %j",
    (v) => {
      expect(validateEmail(v)).toBe("err.email.invalid");
    },
  );

  it("rejects an address longer than 254 characters", () => {
    expect(validateEmail(`${"a".repeat(250)}@x.com`)).toBe("err.email.invalid");
  });
});

describe("validatePassword", () => {
  it("sign-up needs at least 8 characters (US-001)", () => {
    expect(PASSWORD_MIN).toBe(8);
    expect(validatePassword("1234567", "signup")).toBe("err.password.short");
    expect(validatePassword("12345678", "signup")).toBeNull();
  });

  it("requires a value in both modes", () => {
    expect(validatePassword("", "signup")).toBe("err.password.required");
    expect(validatePassword("", "login")).toBe("err.password.required");
  });

  it("login does not enforce the sign-up length rule", () => {
    expect(validatePassword("abc", "login")).toBeNull();
  });

  it("does not trim: spaces are valid characters", () => {
    expect(validatePassword("        ", "signup")).toBeNull();
  });
});
