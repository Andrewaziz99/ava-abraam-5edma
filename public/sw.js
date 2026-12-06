/* 5edma service worker (CR-003). Hand-written, no dependencies.
 * Caches ONLY same-origin static assets + the offline page. Never caches HTML of app pages,
 * API/Firestore traffic or anything cross-origin.
 * BUG-010: the cache name is versioned per build. The page registers "/sw.js?v=<build id>" (see
 * src/components/ServiceWorkerRegistrar.tsx); a new build id = a new worker URL = a new cache, and the old
 * "5edma-*" caches are deleted on activate. */
// Mirror of sanitizeBuildId / buildIdFromSearch / cacheNameForBuild in src/lib/pwa.ts (keep in sync).
const BUILD_ID_PATTERN = /^[A-Za-z0-9._-]{1,40}$/;
const rawBuildId = new URLSearchParams(self.location.search).get("v");
const VERSION = rawBuildId && BUILD_ID_PATTERN.test(rawBuildId) ? rawBuildId : "dev";
const CACHE = "5edma-static-" + VERSION;
const OFFLINE_URL = "/offline.html";
const PRECACHE = [OFFLINE_URL, "/icons/192", "/icons/512", "/icons/maskable", "/icons/180"];
const EXACT = PRECACHE;
const PREFIXES = ["/_next/static/"];

// Mirror of isCacheableAsset in src/lib/pwa.ts (keep in sync).
function isCacheable(request) {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  return EXACT.includes(url.pathname) || PREFIXES.some((p) => url.pathname.startsWith(p));
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("5edma-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // cross-origin (Firebase/Google): untouched

  // Navigations: network-first, never stored; offline page on failure.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE_URL).then((r) => r || Response.error())),
    );
    return;
  }

  if (!isCacheable(request)) return; // let the browser handle it normally

  // Static assets: cache-first (hashed /_next/static files are immutable).
  event.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ||
        fetch(request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy));
          }
          return res;
        }),
    ),
  );
});
