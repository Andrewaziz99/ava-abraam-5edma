import { describe, expect, it } from "vitest";
import { formatDate, formatNumber, todayCairo } from "@/lib/dates";

describe("todayCairo", () => {
  it("returns YYYY-MM-DD with Western digits", () => {
    expect(todayCairo()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("uses the Cairo calendar day, not UTC", () => {
    // 23:30 UTC on 30 Nov is 01:30 on 1 Dec in Cairo (UTC+2, no DST in winter).
    expect(todayCairo(new Date("2026-11-30T23:30:00Z"))).toBe("2026-12-01");
    // 21:30 UTC is still 23:30 on 30 Nov in Cairo.
    expect(todayCairo(new Date("2026-11-30T21:30:00Z"))).toBe("2026-11-30");
  });

  it("handles a year boundary", () => {
    expect(todayCairo(new Date("2026-12-31T22:30:00Z"))).toBe("2027-01-01");
  });
});

describe("formatDate", () => {
  it("formats YYYY-MM-DD as DD/MM/YYYY", () => {
    expect(formatDate("2026-12-01")).toBe("01/12/2026");
    expect(formatDate("2026-11-30")).toBe("30/11/2026");
  });

  it("never outputs Arabic-Indic digits", () => {
    expect(formatDate("2026-12-01")).not.toMatch(/[٠-٩۰-۹]/);
  });

  it("rejects malformed input", () => {
    expect(() => formatDate("1/12/2026")).toThrow(RangeError);
    expect(() => formatDate("")).toThrow(RangeError);
    expect(() => formatDate("2026-12-01T00:00:00Z")).toThrow(RangeError);
  });
});

describe("formatNumber", () => {
  it("uses Western digits", () => {
    expect(formatNumber(75)).toBe("75");
    expect(formatNumber(1234)).toBe("1234");
  });
});
