import { describe, expect, it } from "vitest";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { CONFIG_MISSING_CODE, NOT_ON_DEVICE_CODE, authErrorKey, dataErrorKey, errorCode, type ErrorKey } from "../../src/lib/errors";

const err = (code: string) => Object.assign(new Error(code), { code });

describe("errorCode", () => {
  it("reads a string code and ignores anything else", () => {
    expect(errorCode(err("auth/x"))).toBe("auth/x");
    expect(errorCode({ code: 42 })).toBe("");
    expect(errorCode(null)).toBe("");
    expect(errorCode(undefined)).toBe("");
    expect(errorCode("auth/x")).toBe("");
    expect(errorCode(new Error("no code"))).toBe("");
  });
});

describe("authErrorKey (login)", () => {
  // REQ-005: one generic message, never says which field was wrong.
  it.each([
    "auth/invalid-credential",
    "auth/wrong-password",
    "auth/user-not-found",
    "auth/invalid-email",
    "auth/user-disabled",
    "auth/missing-password",
  ])("maps %s to the generic credential message", (code) => {
    expect(authErrorKey(err(code), "login")).toBe("err.auth.invalid");
  });

  it("does not reveal that an email is registered", () => {
    expect(authErrorKey(err("auth/email-already-in-use"), "login")).toBe("err.unknown");
  });
});

describe("authErrorKey (signup)", () => {
  it("maps email-already-in-use (US-001)", () => {
    expect(authErrorKey(err("auth/email-already-in-use"), "signup")).toBe("err.auth.emailUsed");
  });
  it("maps weak-password and invalid-email", () => {
    expect(authErrorKey(err("auth/weak-password"), "signup")).toBe("err.password.short");
    expect(authErrorKey(err("auth/invalid-email"), "signup")).toBe("err.email.invalid");
  });
  it("never uses the credential message on sign-up", () => {
    expect(authErrorKey(err("auth/invalid-credential"), "signup")).toBe("err.unknown");
  });
});

describe("authErrorKey (both modes)", () => {
  it.each(["login", "signup"] as const)("maps shared codes in %s", (mode) => {
    expect(authErrorKey(err("auth/network-request-failed"), mode)).toBe("err.auth.connectionNeeded");
    expect(authErrorKey(err("auth/too-many-requests"), mode)).toBe("err.auth.tooMany");
    expect(authErrorKey(err(CONFIG_MISSING_CODE), mode)).toBe("err.config.body");
    expect(authErrorKey(err("auth/something-new"), mode)).toBe("err.unknown");
    expect(authErrorKey("boom", mode)).toBe("err.unknown");
    expect(authErrorKey(undefined, mode)).toBe("err.unknown");
  });
});

describe("dataErrorKey", () => {
  it("shows 'class not found' for permission-denied and not-found (US-005)", () => {
    expect(dataErrorKey(err("permission-denied"))).toBe("class.notFound");
    expect(dataErrorKey(err("not-found"))).toBe("class.notFound");
  });
  it("maps connectivity errors and falls back to unknown", () => {
    expect(dataErrorKey(err("unavailable"))).toBe("err.network");
    expect(dataErrorKey(err("deadline-exceeded"))).toBe("err.network");
    expect(dataErrorKey(err("internal"))).toBe("err.unknown");
  });
  it("shows 'not saved on this device', not 'class not found', for a cache miss (TASK-016a)", () => {
    expect(dataErrorKey(err(NOT_ON_DEVICE_CODE))).toBe("data.notOnDevice");
  });
});

describe("error keys exist in both languages (NFR-006)", () => {
  const keys: ErrorKey[] = [
    "err.auth.invalid",
    "err.auth.emailUsed",
    "err.auth.tooMany",
    "err.auth.connectionNeeded",
    "err.email.invalid",
    "err.password.short",
    "err.network",
    "err.offline",
    "err.unknown",
    "err.config.body",
    "data.notOnDevice",
    "class.notFound",
  ];
  const lookup = (tree: unknown, key: string) =>
    key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], tree);

  it.each(keys)("%s is a non-empty string in ar and en", (key) => {
    for (const tree of [ar, en]) {
      const value = lookup(tree, key);
      expect(typeof value).toBe("string");
      expect((value as string).trim()).not.toBe("");
    }
  });
});
