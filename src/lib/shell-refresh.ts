import { REFRESH_SHELL_MESSAGE } from "@/lib/pwa";

/**
 * Ask the service worker to re-fetch the 8 cached app documents (TASK-020). Call it after a successful online
 * language switch so the cached HTML carries the new `lang` / `dir` / messages. Best effort: returns false when
 * there is no active worker (dev, first visit, unsupported browser).
 */
export async function refreshShell(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.serviceWorker) return false;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const worker = navigator.serviceWorker.controller ?? registration?.active ?? null;
    if (!worker) return false;
    worker.postMessage({ type: REFRESH_SHELL_MESSAGE });
    return true;
  } catch {
    return false;
  }
}
