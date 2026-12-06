import { describe, expect, it } from "vitest";
import { GUARD_SELECTOR, shouldInterceptLinkClick, type ClickLike } from "@/lib/unsaved-guard";

const CURRENT = "https://5edma.example/class/attendance?c=abc";
const plain: ClickLike = {
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  defaultPrevented: false,
};
const link = (href: string, extra: { target?: string | null; hasDownload?: boolean } = {}) => ({
  href,
  target: extra.target ?? null,
  hasDownload: extra.hasDownload ?? false,
});

describe("shouldInterceptLinkClick (BUG-001)", () => {
  it("holds back a plain click to another same-origin page", () => {
    expect(shouldInterceptLinkClick(plain, link("https://5edma.example/classes"), CURRENT)).toBe(true);
    expect(shouldInterceptLinkClick(plain, link("https://5edma.example/class?c=abc"), CURRENT)).toBe(true);
    expect(shouldInterceptLinkClick(plain, link("https://5edma.example/class/attendance?c=other"), CURRENT)).toBe(true);
  });

  it("lets the link through for the same page or only a hash change", () => {
    expect(shouldInterceptLinkClick(plain, link("https://5edma.example/class/attendance?c=abc"), CURRENT)).toBe(false);
    expect(shouldInterceptLinkClick(plain, link("https://5edma.example/class/attendance?c=abc#top"), CURRENT)).toBe(false);
  });

  it("ignores modified clicks, non-primary buttons and already-handled events", () => {
    const to = link("https://5edma.example/classes");
    expect(shouldInterceptLinkClick({ ...plain, ctrlKey: true }, to, CURRENT)).toBe(false);
    expect(shouldInterceptLinkClick({ ...plain, metaKey: true }, to, CURRENT)).toBe(false);
    expect(shouldInterceptLinkClick({ ...plain, shiftKey: true }, to, CURRENT)).toBe(false);
    expect(shouldInterceptLinkClick({ ...plain, altKey: true }, to, CURRENT)).toBe(false);
    expect(shouldInterceptLinkClick({ ...plain, button: 1 }, to, CURRENT)).toBe(false);
    expect(shouldInterceptLinkClick({ ...plain, defaultPrevented: true }, to, CURRENT)).toBe(false);
  });

  it("ignores new-tab, download and cross-origin links", () => {
    expect(shouldInterceptLinkClick(plain, link("https://5edma.example/classes", { target: "_blank" }), CURRENT)).toBe(false);
    expect(shouldInterceptLinkClick(plain, link("https://5edma.example/classes", { target: "_self" }), CURRENT)).toBe(true);
    expect(shouldInterceptLinkClick(plain, link("https://5edma.example/x.pdf", { hasDownload: true }), CURRENT)).toBe(false);
    expect(shouldInterceptLinkClick(plain, link("https://other.example/classes"), CURRENT)).toBe(false);
    expect(shouldInterceptLinkClick(plain, link("mailto:a@b.c"), CURRENT)).toBe(false);
  });

  it("does not throw on a malformed URL", () => {
    expect(shouldInterceptLinkClick(plain, link("http://"), CURRENT)).toBe(false);
    expect(shouldInterceptLinkClick(plain, link("/classes"), "not a url")).toBe(false);
  });

  it("targets links and explicitly marked controls", () => {
    expect(GUARD_SELECTOR).toContain("a[href]");
    expect(GUARD_SELECTOR).toContain("[data-unsaved-guard]");
  });
});
