import { describe, expect, it } from "vitest";
import { INSTALL_DISMISS_MS, dismissUntil, isDismissed, isIos, isStandalone } from "@/lib/install";

describe("isStandalone", () => {
  it("is true for display-mode standalone", () => {
    expect(isStandalone({ displayModeStandalone: true })).toBe(true);
  });
  it("is true for iOS navigator.standalone", () => {
    expect(isStandalone({ displayModeStandalone: false, navigatorStandalone: true })).toBe(true);
  });
  it("is false in a normal browser tab", () => {
    expect(isStandalone({ displayModeStandalone: false })).toBe(false);
    expect(isStandalone({ displayModeStandalone: false, navigatorStandalone: false })).toBe(false);
  });
});

describe("isIos", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
  const macUa = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15";
  it("detects iPhone and iPad user agents", () => {
    expect(isIos({ userAgent: iphone, platform: "iPhone", maxTouchPoints: 5 })).toBe(true);
    expect(isIos({ userAgent: "Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)", platform: "iPad", maxTouchPoints: 5 })).toBe(true);
  });
  it("detects iPadOS that reports as a Mac with a touch screen", () => {
    expect(isIos({ userAgent: macUa, platform: "MacIntel", maxTouchPoints: 5 })).toBe(true);
  });
  it("does not treat a real Mac or other platforms as iOS", () => {
    expect(isIos({ userAgent: macUa, platform: "MacIntel", maxTouchPoints: 0 })).toBe(false);
    expect(isIos({ userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/120", platform: "Linux armv8l", maxTouchPoints: 5 })).toBe(false);
    expect(isIos({ userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/120", platform: "Win32", maxTouchPoints: 0 })).toBe(false);
  });
});

describe("dismissal", () => {
  const now = 1_800_000_000_000;
  it("dismissUntil is exactly 7 days ahead", () => {
    expect(dismissUntil(now)).toBe(now + 7 * 24 * 60 * 60 * 1000);
    expect(INSTALL_DISMISS_MS).toBe(604_800_000);
  });
  it("is dismissed right after dismissing and until the window ends", () => {
    const stored = String(dismissUntil(now));
    expect(isDismissed(now, stored)).toBe(true);
    expect(isDismissed(now + INSTALL_DISMISS_MS - 1, stored)).toBe(true);
  });
  it("shows again once 7 days have passed", () => {
    const stored = String(dismissUntil(now));
    expect(isDismissed(now + INSTALL_DISMISS_MS, stored)).toBe(false);
    expect(isDismissed(now + INSTALL_DISMISS_MS + 1, stored)).toBe(false);
  });
  it("ignores missing, empty, garbage and absurd stored values", () => {
    expect(isDismissed(now, null)).toBe(false);
    expect(isDismissed(now, undefined)).toBe(false);
    expect(isDismissed(now, "")).toBe(false);
    expect(isDismissed(now, "abc")).toBe(false);
    expect(isDismissed(now, String(now + INSTALL_DISMISS_MS * 10))).toBe(false);
  });
});
