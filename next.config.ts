import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Security headers (architecture §7, TASK-013).
// `next dev` needs eval (React refresh) and a websocket (HMR); production does not.
const isDev = process.env.NODE_ENV === "development";

// Firebase Web SDK endpoints actually used (src/lib/firebase.ts):
// - Auth (email/password, no popup/redirect resolver, so no auth iframe and no gapi script):
//   identitytoolkit.googleapis.com (sign-in/up, lookup) and securetoken.googleapis.com (token refresh).
//   www.googleapis.com is kept for older Identity Toolkit paths some SDK versions still call.
// - Firestore (WebChannel / long polling over HTTPS): firestore.googleapis.com.
// Not wildcarded on purpose. If a call is blocked in a real browser, the console names the blocked URL;
// the documented fallback is `https://*.googleapis.com` (see dev-log, TASK-013).
const firebaseConnect = [
  "https://identitytoolkit.googleapis.com",
  "https://securetoken.googleapis.com",
  "https://firestore.googleapis.com",
  "https://www.googleapis.com",
];

// Emulators (NEXT_PUBLIC_USE_FIREBASE_EMULATORS) and HMR only in dev.
const devConnect = [
  "http://127.0.0.1:9099",
  "http://127.0.0.1:8080",
  "http://localhost:9099",
  "http://localhost:8080",
  "ws://localhost:*",
];

const csp = [
  // Everything not listed below falls back to same-origin only.
  "default-src 'self'",
  // Next.js emits inline bootstrap scripts; without a nonce middleware they need 'unsafe-inline'
  // (accepted risk, architecture §7: React escapes output, no dangerouslySetInnerHTML, no third-party scripts).
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  // Tailwind output is a file, but Next/React inject small inline style blocks and style attributes.
  "style-src 'self' 'unsafe-inline'",
  // data:/blob: for inline SVG/icons and the ImageResponse icons served from /icons/*.
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${[...firebaseConnect, ...(isDev ? devConnect : [])].join(" ")}`,
  // No iframes are used (Auth has no popup/redirect resolver), so none are allowed.
  "frame-src 'none'",
  // Service worker /sw.js (CR-003) and the web manifest.
  "worker-src 'self'",
  "manifest-src 'self'",
  // No plugins, no <base> hijack, forms only to ourselves, and nobody may frame the app (clickjacking).
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // Two years, subdomains, preload-eligible. Browsers ignore it over plain http (localhost).
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Stop MIME sniffing (e.g. a script served as text).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Do not leak full URLs (class ids are in the query string) to other origins.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The app needs none of these browser features.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Legacy equivalent of frame-ancestors 'none' for old browsers.
  { key: "X-Frame-Options", value: "DENY" },
];

const nextConfig: NextConfig = {
  // Do not advertise the framework (`X-Powered-By: Next.js`).
  poweredByHeader: false,
  // BUG-010: one id per build (Vercel commit SHA, else the build time). The registrar appends it to /sw.js so each
  // deploy gets its own service-worker URL and cache name. Not a secret; it ends up in the client bundle.
  env: {
    NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now()),
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        // CR-003: the service worker must always be revalidated so a new deploy is picked up.
        // Also matched by the rule above; the keys do not overlap, so both sets apply.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

// No i18n routing: the locale comes from the NEXT_LOCALE cookie (src/i18n/request.ts).
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
