import { describe, expect, it } from "vitest";
import {
  buildIdFromSearch,
  cacheNameForBuild,
  isCacheableAsset,
  sanitizeBuildId,
  shouldRegisterServiceWorker,
  swUrlForBuild,
} from "@/lib/pwa";

const ORIGIN = "https://5edma.example";

describe("shouldRegisterServiceWorker", () => {
  it("registers only in production with serviceWorker support", () => {
    expect(shouldRegisterServiceWorker("production", { serviceWorker: {} })).toBe(true);
    expect(shouldRegisterServiceWorker("development", { serviceWorker: {} })).toBe(false);
    expect(shouldRegisterServiceWorker("production", {})).toBe(false);
    expect(shouldRegisterServiceWorker("production", undefined)).toBe(false);
  });
});

describe("service worker versioning (BUG-010)", () => {
  const sha = "3f2a9c1d5e7b8a4c6d0e1f2a3b4c5d6e7f8a9b0c";

  it("accepts a commit SHA or timestamp and falls back to dev for anything unsafe", () => {
    expect(sanitizeBuildId(sha)).toBe(sha);
    expect(sanitizeBuildId("1765100000000")).toBe("1765100000000");
    expect(sanitizeBuildId(undefined)).toBe("dev");
    expect(sanitizeBuildId(null)).toBe("dev");
    expect(sanitizeBuildId("")).toBe("dev");
    expect(sanitizeBuildId("a/b")).toBe("dev");
    expect(sanitizeBuildId("a b")).toBe("dev");
    expect(sanitizeBuildId("x".repeat(41))).toBe("dev");
  });

  it("builds the registration URL with the build id", () => {
    expect(swUrlForBuild(sha)).toBe(`/sw.js?v=${sha}`);
    expect(swUrlForBuild(undefined)).toBe("/sw.js?v=dev");
  });

  it("reads the build id back from the worker's own location.search", () => {
    expect(buildIdFromSearch(`?v=${sha}`)).toBe(sha);
    expect(buildIdFromSearch("")).toBe("dev");
    expect(buildIdFromSearch("?v=")).toBe("dev");
    expect(buildIdFromSearch("?v=../x")).toBe("dev");
    expect(buildIdFromSearch("?other=1")).toBe("dev");
  });

  it("round-trips: register URL -> search -> cache name, different per build", () => {
    const search = swUrlForBuild(sha).split("?")[1];
    expect(buildIdFromSearch(`?${search}`)).toBe(sha);
    expect(cacheNameForBuild(sha)).toBe(`5edma-static-${sha}`);
    expect(cacheNameForBuild(sha)).not.toBe(cacheNameForBuild("other"));
    expect(cacheNameForBuild(undefined)).toBe("5edma-static-dev");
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
