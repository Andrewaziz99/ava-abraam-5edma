// Pure PWA helpers (CR-003). public/sw.js mirrors `isCacheableAsset` (it cannot import modules);
// keep the two in sync. The unit test covers this version.

export const SW_URL = "/sw.js";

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
