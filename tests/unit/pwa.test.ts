import { describe, expect, it } from "vitest";
import { isCacheableAsset, shouldRegisterServiceWorker } from "@/lib/pwa";

const ORIGIN = "https://5edma.example";

describe("shouldRegisterServiceWorker", () => {
  it("registers only in production with serviceWorker support", () => {
    expect(shouldRegisterServiceWorker("production", { serviceWorker: {} })).toBe(true);
    expect(shouldRegisterServiceWorker("development", { serviceWorker: {} })).toBe(false);
    expect(shouldRegisterServiceWorker("production", {})).toBe(false);
    expect(shouldRegisterServiceWorker("production", undefined)).toBe(false);
  });
});

describe("isCacheableAsset", () => {
  it("allows same-origin static assets and the offline page", () => {
    expect(isCacheableAsset("GET", `${ORIGIN}/_next/static/chunks/a.js`, ORIGIN)).toBe(true);
    expect(isCacheableAsset("GET", `${ORIGIN}/offline.html`, ORIGIN)).toBe(true);
    expect(isCacheableAsset("GET", `${ORIGIN}/icons/192`, ORIGIN)).toBe(true);
  });
  it("rejects non-GET, cross-origin, pages, API and invalid URLs", () => {
    expect(isCacheableAsset("POST", `${ORIGIN}/_next/static/a.js`, ORIGIN)).toBe(false);
    expect(isCacheableAsset("GET", "https://firestore.googleapis.com/_next/static/a.js", ORIGIN)).toBe(false);
    expect(isCacheableAsset("GET", `${ORIGIN}/classes`, ORIGIN)).toBe(false);
    expect(isCacheableAsset("GET", `${ORIGIN}/api/x`, ORIGIN)).toBe(false);
    expect(isCacheableAsset("GET", "not a url", ORIGIN)).toBe(false);
  });
});
