/* 5edma service worker v2 (CR-003, CR-004 / TASK-020, ADR-002 option D). Hand-written, no dependencies.
 *
 * What it does:
 *  - install: precaches the 8 app documents + every /_next/static asset they reference (HTML scan, then CSS scan
 *    for fonts) + /offline.html + icons, all in ONE per-build cache. Atomic: if anything required fails, the install
 *    fails, the half-built cache is deleted and the previous worker keeps running.
 *  - navigations: network-first with a 3 s timeout, then the cached document (matched by pathname, ignoring search
 *    and Vary), then /offline.html (only for URLs that are not part of the shell).
 *  - /_next/static, icons, offline.html: cache-first.
 *  - never touches non-GET, cross-origin (Firebase/Google), RSC fetches (not mode "navigate") or API traffic.
 *  - "refresh-shell" message: re-fetches the 8 documents (after a language switch).
 * BUG-010: the cache name is versioned per build. The page registers "/sw.js?v=<build id>" (see
 * src/components/ServiceWorkerRegistrar.tsx); a new build id = a new worker URL = a new cache, and the old
 * "5edma-*" caches are deleted on activate.
 * The pure helpers below are mirrored in src/lib/pwa.ts (and unit-tested there): keep both in sync. */

// ---- Mirror of src/lib/pwa.ts (keep in sync) ----
const BUILD_ID_PATTERN = /^[A-Za-z0-9._-]{1,40}$/;
const rawBuildId = new URLSearchParams(self.location.search).get("v");
const VERSION = rawBuildId && BUILD_ID_PATTERN.test(rawBuildId) ? rawBuildId : "dev";
const CACHE_PREFIX = "5edma-";
const CACHE = CACHE_PREFIX + "static-" + VERSION;
const OFFLINE_URL = "/offline.html";
const ICONS = ["/icons/192", "/icons/512", "/icons/maskable", "/icons/180"];
const EXACT = [OFFLINE_URL, ...ICONS];
const PREFIXES = ["/_next/static/"];
const SHELL_DOCUMENTS = [
  "/login",
  "/signup",
  "/classes",
  "/class",
  "/class/members",
  "/class/categories",
  "/class/attendance",
  "/class/dashboard",
];
const SHELL_ALIASES = { "/": "/classes" }; // "/" is a 307 to /classes: never stored, answered with /classes
const NAVIGATION_TIMEOUT_MS = 3000;
const REFRESH_SHELL_MESSAGE = "refresh-shell";
const FETCH_CONCURRENCY = 6;
const STATIC_REF = /(?:\/_next\/)?static\/(?:chunks|css|media)\/[A-Za-z0-9_.~%@+\-[\]]+/g;
const CSS_URL = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]*))\s*\)/g;

function shellDocumentFor(pathname) {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const target = Object.prototype.hasOwnProperty.call(SHELL_ALIASES, p) ? SHELL_ALIASES[p] : p;
  return SHELL_DOCUMENTS.includes(target) ? target : null;
}

function extractStaticAssetPaths(text) {
  const found = new Set();
  for (const m of text.matchAll(STATIC_REF)) {
    const ref = m[0];
    if (ref.includes("..")) continue;
    found.add(ref.startsWith("/_next/") ? ref : "/_next/" + ref);
  }
  return [...found].sort();
}

function extractCssAssetPaths(css, cssUrl) {
  const base = new URL(cssUrl);
  const found = new Set();
  for (const m of css.matchAll(CSS_URL)) {
    const ref = (m[1] ?? m[2] ?? m[3] ?? "").trim();
    if (!ref) continue;
    let u;
    try {
      u = new URL(ref, base);
    } catch {
      continue;
    }
    if (u.origin !== base.origin) continue; // also drops data: URLs (opaque origin)
    if (u.pathname.includes("..") || !PREFIXES.some((p) => u.pathname.startsWith(p))) continue;
    found.add(u.pathname);
  }
  return [...found].sort();
}

function isStorableDocument(res) {
  if (res.status !== 200 || res.redirected) return false;
  try {
    return new URL(res.url).origin === self.location.origin;
  } catch {
    return false;
  }
}

function isCacheable(request) {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  return EXACT.includes(url.pathname) || PREFIXES.some((p) => url.pathname.startsWith(p));
}
// ---- end mirror ----

const MATCH_DOC = { ignoreSearch: true, ignoreVary: true };
const MATCH_ASSET = { ignoreSearch: true };

async function fetchDocument(path) {
  const res = await fetch(new Request(path, { cache: "reload", credentials: "same-origin" }));
  if (!isStorableDocument(res)) throw new Error("shell document not storable: " + path + " (" + res.status + ")");
  return { path, res, text: await res.clone().text() };
}

/** Fetch `queue` (and anything the CSS files in it reference) into `cache`. Throws on the first failure. */
async function fetchAssetsInto(cache, initial, skipExisting) {
  const seen = new Set(initial);
  let queue = [...seen];
  while (queue.length) {
    const next = [];
    for (let i = 0; i < queue.length; i += FETCH_CONCURRENCY) {
      await Promise.all(
        queue.slice(i, i + FETCH_CONCURRENCY).map(async (path) => {
          const isCss = path.endsWith(".css");
          if (skipExisting && !isCss && (await cache.match(path, MATCH_ASSET))) return;
          const res = await fetch(path, { credentials: "same-origin" });
          if (!res.ok) throw new Error("asset failed: " + path + " (" + res.status + ")");
          if (isCss) {
            const css = await res.clone().text();
            for (const p of extractCssAssetPaths(css, new URL(path, self.location.origin).href)) {
              if (!seen.has(p)) {
                seen.add(p);
                next.push(p);
              }
            }
          }
          await cache.put(path, res);
        }),
      );
    }
    queue = next;
  }
}

/** Documents first (to learn the assets), assets next, documents stored LAST so HTML never outruns its chunks. */
async function buildShell(cache, skipExisting) {
  const docs = await Promise.all(SHELL_DOCUMENTS.map(fetchDocument));
  const assets = new Set();
  for (const d of docs) for (const p of extractStaticAssetPaths(d.text)) assets.add(p);
  await fetchAssetsInto(cache, assets, skipExisting);
  for (const d of docs) await cache.put(d.path, d.res);
  return { documents: docs.length, assets: assets.size };
}

async function install() {
  const cache = await caches.open(CACHE);
  try {
    // Required, non-scanned files: all or nothing (no optional addAll).
    await Promise.all(EXACT.map(async (p) => {
      const res = await fetch(p, { credentials: "same-origin" });
      if (!res.ok) throw new Error("precache failed: " + p + " (" + res.status + ")");
      await cache.put(p, res);
    }));
    const stats = await buildShell(cache, false);
    console.info("[5edma sw] shell ready:", stats.documents, "documents,", stats.assets, "scanned assets, cache", CACHE);
  } catch (err) {
    await caches.delete(CACHE); // never leave half a shell; the old worker keeps running
    throw err;
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(install().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (!event.data || event.data.type !== REFRESH_SHELL_MESSAGE) return;
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => buildShell(cache, true))
      .catch(() => {}), // best effort: the old documents stay
  );
});

/** Store a fresh document only if every chunk it references is already in this cache (no HTML/JS build skew). */
async function storeFreshDocument(doc, res) {
  if (!isStorableDocument(res)) return;
  const copy = res.clone();
  try {
    const cache = await caches.open(CACHE);
    const text = await copy.clone().text();
    for (const p of extractStaticAssetPaths(text)) {
      if (!(await cache.match(p, MATCH_ASSET))) return;
    }
    await cache.put(doc, copy);
  } catch {
    // storage problems must never break navigation
  }
}

async function offlineResponse() {
  const cache = await caches.open(CACHE);
  return (await cache.match(OFFLINE_URL)) || Response.error();
}

async function handleNavigation(event) {
  const request = event.request;
  const doc = shellDocumentFor(new URL(request.url).pathname);
  if (!doc) {
    // Not part of the shell: network, else the offline page.
    return fetch(request).catch(offlineResponse);
  }
  const isAlias = new URL(request.url).pathname !== doc && new URL(request.url).pathname !== doc + "/";
  const pending = [];
  const network = fetch(request)
    .then((res) => {
      if (!isAlias) pending.push(storeFreshDocument(doc, res));
      return res;
    })
    .catch(() => null);
  // Keep the worker alive until the network answer (even a late one) has refreshed the cache.
  event.waitUntil(network.then(() => Promise.all(pending)));
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), NAVIGATION_TIMEOUT_MS));

  const first = await Promise.race([network, timeout]);
  if (first && first.status < 500) return first;

  const cache = await caches.open(CACHE);
  const cached = await cache.match(doc, MATCH_DOC);
  if (cached) return cached; // the network fetch keeps running and refreshes the cache for next time
  if (first) return first;
  const late = await network; // no cached copy: give the network all the time it needs
  return late || offlineResponse();
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // cross-origin (Firebase/Google): untouched

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(event));
    return;
  }

  if (!isCacheable(request)) return; // RSC fetches, API, anything else: let the browser handle it

  // Static assets: cache-first (hashed /_next/static files are immutable). Lazy chunks (html2canvas/jspdf) are not
  // precached; they are stored the first time they are fetched online and simply fail offline if never loaded.
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.match(request, MATCH_ASSET).then(
          (hit) =>
            hit ||
            fetch(request).then((res) => {
              if (res.ok) cache.put(request, res.clone());
              return res;
            }),
        ),
      ),
  );
});
