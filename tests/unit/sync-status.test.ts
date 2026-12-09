import { describe, expect, it } from "vitest";
import { deriveStatus, failureReasonKey, isOnline } from "@/lib/sync/status";

const base = { online: true, pending: 0, failed: 0, flash: false };

describe("deriveStatus", () => {
  it("is online when nothing is going on", () => {
    expect(deriveStatus(base)).toBe("online");
  });

  it("is offline when disconnected, even with changes waiting", () => {
    expect(deriveStatus({ ...base, online: false })).toBe("offline");
    expect(deriveStatus({ ...base, online: false, pending: 3 })).toBe("offline");
  });

  it("is pending while online with N > 0", () => {
    expect(deriveStatus({ ...base, pending: 2 })).toBe("pending");
  });

  it("is synced during the flash and returns to online after it", () => {
    expect(deriveStatus({ ...base, flash: true })).toBe("synced");
    expect(deriveStatus({ ...base, flash: false })).toBe("online");
  });

  it("pending beats synced", () => {
    expect(deriveStatus({ ...base, pending: 1, flash: true })).toBe("pending");
  });

  it("error beats everything", () => {
    expect(deriveStatus({ ...base, failed: 1, pending: 2, online: false, flash: true })).toBe("error");
  });

  it("is offline (not synced) when the flash is set but the connection is gone", () => {
    expect(deriveStatus({ ...base, online: false, flash: true })).toBe("offline");
  });
});

describe("isOnline", () => {
  it("treats an unknown SDK state as connected", () => {
    expect(isOnline(true, null)).toBe(true);
  });
  it("needs both signals", () => {
    expect(isOnline(true, true)).toBe(true);
    expect(isOnline(true, false)).toBe(false);
    expect(isOnline(false, true)).toBe(false);
    expect(isOnline(false, null)).toBe(false);
  });
});

describe("failureReasonKey", () => {
  it("maps Firestore codes to message keys", () => {
    expect(failureReasonKey("permission-denied")).toBe("sync.reason.denied");
    expect(failureReasonKey("unauthenticated")).toBe("sync.reason.denied");
    expect(failureReasonKey("not-found")).toBe("sync.reason.missing");
    expect(failureReasonKey("unavailable")).toBe("sync.reason.network");
    expect(failureReasonKey("deadline-exceeded")).toBe("sync.reason.network");
    expect(failureReasonKey("")).toBe("sync.reason.unknown");
    expect(failureReasonKey("something-else")).toBe("sync.reason.unknown");
  });
});
