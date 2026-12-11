// Pure PWA helpers (CR-003). public/sw.js mirrors `isCacheableAsset` (it cannot import modules);
// keep the two in sync. The unit test covers this version.

export const SW_URL = "/sw.js";

/** Cache name prefix; the service worker deletes every `5edma-*` cache that is not the current one. */
export const CACHE_PREFIX = "5edma-";

const BUILD_ID_PATTERN = /^[A-Za-z0-9._-]{1,40}$/;

/**
 * BUG-010: a build identifier that is safe to put in a URL and a cache name. Anything else (missing, too long,
 * odd characters) becomes "dev", so a bad value can never break registration. public/sw.js mirrors this.
 */
export function sanitizeBuildId(value: string | null | undefined): string {
  return value && BUILD_ID_PATTERN.test(value) ? value : "dev";
}

/** `/sw.js?v=<build id>`: a new URL per deploy makes the browser install the new worker and rotate the cache. */
export function swUrlForBuild(buildId: string | null | undefined): string {
  return `${SW_URL}?v=${encodeURIComponent(sanitizeBuildId(buildId))}`;
}

/** The build id the worker was registered with, read from its own `location.search` (`?v=...`). */
export function buildIdFromSearch(search: string): string {
  return sanitizeBuildId(new URLSearchParams(search).get("v"));
}

/** Name of the static-assets cache for a build. */
export function cacheNameForBuild(buildId: string | null | undefined): string {
  return `${CACHE_PREFIX}static-${sanitizeBuildId(buildId)}`;
}

export const OFFLINE_URL = "/offline.html";
export const CACHEABLE_EXACT = [OFFLINE_URL, "/icons/192", "/icons/512", "/icons/maskable", "/icons/180"];
export const CACHEABLE_PREFIXES = ["/_next/static/"];

// ---- App shell (TASK-020, ADR-002 option D). public/sw.js mirrors everything below; keep in sync. ----

/** The 8 real documents of the app. `/class` is one document for every class (the id is `?c=<id>`). */
export const SHELL_DOCUMENTS = [
  "/login",
  "/signup",
  "/classes",
  "/class",
  "/class/members",
  "/class/categories",
  "/class/attendance",
  "/class/dashboard",
] as const;

/** `/` is a 307 to `/classes`: never stored, answered with the cached `/classes`. */
export const SHELL_ALIASES: Readonly<Record<string, string>> = { "/": "/classes" };

export const NAVIGATION_TIMEOUT_MS = 3000;
export const REFRESH_SHELL_MESSAGE = "refresh-shell";

/** The shell document that answers `pathname` (alias and trailing slash resolved), or null if it is not in the shell. */
export function shellDocumentFor(pathname: string): string | null {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const target = Object.prototype.hasOwnProperty.call(SHELL_ALIASES, p) ? SHELL_ALIASES[p] : p;
  return (SHELL_DOCUMENTS as readonly string[]).includes(target) ? target : null;
}

// Matches "/_next/static/chunks/a.js" in src/href AND the prefix-less "static/chunks/a.js" inside the RSC payload.
const STATIC_REF = /(?:\/_next\/)?static\/(?:chunks|css|media)\/[A-Za-z0-9_.~%@+\-[\]]+/g;
const CSS_URL = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]*))\s*\)/g;

/** Level 1 of the scan: every `/_next/static/(chunks|css|media)/...` path in a document, unique, sorted. */
export function extractStaticAssetPaths(text: string): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(STATIC_REF)) {
    const ref = m[0];
    if (ref.includes("..")) continue;
    found.add(ref.startsWith("/_next/") ? ref : "/_next/" + ref);
  }
  return [...found].sort();
}

/** Level 2 of the scan: same-origin `/_next/static/` files referenced by `url(...)` in a CSS file (fonts). */
export function extractCssAssetPaths(css: string, cssUrl: string): string[] {
  const base = new URL(cssUrl);
  const found = new Set<string>();
  for (const m of css.matchAll(CSS_URL)) {
    const ref = (m[1] ?? m[2] ?? m[3] ?? "").trim();
    if (!ref) continue;
    let u: URL;
    try {
      u = new URL(ref, base);
    } catch {
      continue;
    }
    if (u.origin !== base.origin) continue;
    if (u.pathname.includes("..") || !CACHEABLE_PREFIXES.some((p) => u.pathname.startsWith(p))) continue;
    found.add(u.pathname);
  }
  return [...found].sort();
}

/** Only a plain, same-origin 200 may replace a cached document (never a redirect such as `/` or an error page). */
export function isStorableDocument(res: { status: number; redirected: boolean; url: string }, ownOrigin: string): boolean {
  if (res.status !== 200 || res.redirected) return false;
  try {
    return new URL(res.url).origin === ownOrigin;
  } catch {
    return false;
  }
}

/** Register the service worker only in production and only where the API exists. */
export function shouldRegisterServiceWorker(nodeEnv: string | undefined, nav: { serviceWorker?: unknown } | undefined): boolean {
  return nodeEnv === "production" && !!nav && !!nav.serviceWorker;
}

/** Only static, non-private, same-origin GET assets may be cached. Never HTML of app pages, API or cross-origin. */
export function isCacheableAsset(method: string, requestUrl: string, ownOrigin: string): boolean {
  if (method !== "GET") return false;
  let url: URL;
  try {
    url = new URL(requestUrl);
  } catch {
    return false;
  }
  if (url.origin !== ownOrigin) return false;
  if (CACHEABLE_EXACT.includes(url.pathname)) return true;
  return CACHEABLE_PREFIXES.some((p) => url.pathname.startsWith(p));
}
