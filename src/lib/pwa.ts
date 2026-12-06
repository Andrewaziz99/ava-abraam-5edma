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

export const CACHEABLE_EXACT = ["/offline.html", "/icons/192", "/icons/512", "/icons/maskable", "/icons/180"];
export const CACHEABLE_PREFIXES = ["/_next/static/"];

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
