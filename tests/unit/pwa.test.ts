import { describe, expect, it } from "vitest";
import {
  buildIdFromSearch,
  cacheNameForBuild,
  extractCssAssetPaths,
  extractStaticAssetPaths,
  isCacheableAsset,
  isStorableDocument,
  sanitizeBuildId,
  SHELL_DOCUMENTS,
  shellDocumentFor,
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

describe("app shell (TASK-020)", () => {
  it("has the 8 real documents and no /offline or dynamic segment", () => {
    expect(SHELL_DOCUMENTS).toHaveLength(8);
    expect(new Set(SHELL_DOCUMENTS).size).toBe(8);
    expect(SHELL_DOCUMENTS).not.toContain("/");
  });

  it("resolves shell documents, the / alias and trailing slashes; rejects everything else", () => {
    for (const d of SHELL_DOCUMENTS) expect(shellDocumentFor(d)).toBe(d);
    expect(shellDocumentFor("/")).toBe("/classes");
    expect(shellDocumentFor("/class/")).toBe("/class");
    expect(shellDocumentFor("/class/attendance/")).toBe("/class/attendance");
    expect(shellDocumentFor("/class/unknown")).toBeNull();
    expect(shellDocumentFor("/api/x")).toBeNull();
    expect(shellDocumentFor("/offline.html")).toBeNull();
    expect(shellDocumentFor("")).toBeNull();
    expect(shellDocumentFor("/constructor")).toBeNull();
  });

  it("scans HTML for chunk, css and media paths in attributes and in the RSC payload", () => {
    const html = [
      '<link rel="stylesheet" href="/_next/static/css/app.abc123.css?dpl=1"/>',
      '<script src="/_next/static/chunks/main-app.js" async=""></script>',
      '<script>self.__next_f.push([1,"[\\"static/chunks/route~1.js\\",\\"static/chunks/%5Bx%5D.js\\"]"])</script>',
      '<script src="/_next/static/chunks/main-app.js"></script>',
      '<a href="/_next/static/chunks/../../secret.js">x</a>',
      "<p>static/other/file.js and plain text</p>",
    ].join("\n");
    expect(extractStaticAssetPaths(html)).toEqual([
      "/_next/static/chunks/%5Bx%5D.js",
      "/_next/static/chunks/main-app.js",
      "/_next/static/chunks/route~1.js",
      "/_next/static/css/app.abc123.css",
    ]);
    expect(extractStaticAssetPaths("")).toEqual([]);
  });

  it("scans CSS url(...) for same-origin static fonts and ignores data: and cross-origin", () => {
    const css = `
      @font-face { src: url(../media/cairo-arabic.woff2) format("woff2"); }
      @font-face { src: url("../media/cairo-latin.woff2?x=1#f"); }
      @font-face { src: url('/_next/static/media/abs.woff2'); }
      .a { background: url(data:image/svg+xml;base64,AAAA); }
      .b { background: url(https://fonts.gstatic.com/x.woff2); }
      .c { background: url(/icons/192); }
      .d { background: url(); }
    `;
    expect(extractCssAssetPaths(css, `${ORIGIN}/_next/static/css/app.css`)).toEqual([
      "/_next/static/media/abs.woff2",
      "/_next/static/media/cairo-arabic.woff2",
      "/_next/static/media/cairo-latin.woff2",
    ]);
  });

  it("stores only plain same-origin 200 documents (never redirects or errors)", () => {
    const ok = { status: 200, redirected: false, url: `${ORIGIN}/classes` };
    expect(isStorableDocument(ok, ORIGIN)).toBe(true);
    expect(isStorableDocument({ ...ok, status: 307 }, ORIGIN)).toBe(false);
    expect(isStorableDocument({ ...ok, status: 404 }, ORIGIN)).toBe(false);
    expect(isStorableDocument({ ...ok, redirected: true }, ORIGIN)).toBe(false);
    expect(isStorableDocument({ ...ok, url: "https://evil.example/classes" }, ORIGIN)).toBe(false);
    expect(isStorableDocument({ ...ok, url: "" }, ORIGIN)).toBe(false);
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
