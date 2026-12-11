"use client";

import { useEffect } from "react";
import { shouldRegisterServiceWorker, swUrlForBuild } from "@/lib/pwa";

/**
 * Registers /sw.js?v=<build id> in production only (BUG-010). Renders nothing; no state.
 * TASK-020: the worker precaches the app shell on install (offline launch); test it with `npm run build && npm start`.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (!shouldRegisterServiceWorker(process.env.NODE_ENV, typeof navigator === "undefined" ? undefined : navigator)) return;
    // Literal property read so Next.js inlines the value (set in next.config.ts).
    const url = swUrlForBuild(process.env.NEXT_PUBLIC_BUILD_ID);
    navigator.serviceWorker.register(url, { scope: "/" }).catch(() => {
      // Non-fatal: the app works without the service worker.
    });
  }, []);
  return null;
}
