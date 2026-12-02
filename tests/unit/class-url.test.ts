import { describe, expect, it } from "vitest";
import { classHref } from "@/lib/class-url";

describe("classHref", () => {
  it("builds the hub URL with the id in the query string", () => {
    expect(classHref("abc123")).toBe("/class?c=abc123");
  });

  it("builds the sub-page URLs", () => {
    expect(classHref("abc123", "members")).toBe("/class/members?c=abc123");
    expect(classHref("abc123", "categories")).toBe("/class/categories?c=abc123");
    expect(classHref("abc123", "attendance")).toBe("/class/attendance?c=abc123");
    expect(classHref("abc123", "dashboard")).toBe("/class/dashboard?c=abc123");
  });

  it("encodes the id", () => {
    expect(classHref("a/b")).toBe("/class?c=a%2Fb");
  });
});
