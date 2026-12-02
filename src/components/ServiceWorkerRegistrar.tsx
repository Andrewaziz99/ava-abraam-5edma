"use client";

import { useEffect } from "react";
import { SW_URL, shouldRegisterServiceWorker } from "@/lib/pwa";

/** Registers /sw.js in production only. Renders nothing; no state. */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (!shouldRegisterServiceWorker(process.env.NODE_ENV, typeof navigator === "undefined" ? undefined : navigator)) return;
    navigator.serviceWorker.register(SW_URL, { scope: "/" }).catch(() => {
      // Non-fatal: the app works without the service worker.
    });
  }, []);
  return null;
}
