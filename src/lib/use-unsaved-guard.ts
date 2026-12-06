"use client";

import { useEffect, useRef, useState } from "react";
import { GUARD_SELECTOR, shouldInterceptLinkClick } from "./unsaved-guard";

type Pending = {
  /** Runs the held-back action after the user chose to discard. */
  proceed: () => void;
  /** The action was a Back gesture that consumed the sentinel history entry; Keep must push it again. */
  rearm: boolean;
};

/**
 * Unsaved-changes guard (BUG-001, REQ-032). While `active` it:
 *  - asks the browser to confirm reload / tab close / address-bar navigation (`beforeunload`);
 *  - holds back clicks on same-origin links and on `[data-unsaved-guard]` elements (capture phase, so the
 *    Next.js Link handler never sees them) and reports them through `open`;
 *  - catches the browser Back button / gesture with a sentinel history entry pushed while active.
 * Render a ConfirmDialog with `open`, `confirm` (discard and continue) and `cancel` (keep editing).
 *
 * Known limitations: the sentinel entry stays in the history after a save or after leaving through a link,
 * so one extra Back press may land on the same screen. Forward navigation by gesture is not intercepted.
 * Events set state from handlers only, never synchronously in an effect body.
 */
export function useUnsavedGuard(active: boolean): { open: boolean; confirm: () => void; cancel: () => void } {
  const [open, setOpen] = useState(false);
  const pendingRef = useRef<Pending | null>(null);
  // Set once the user chose to discard, so the action we replay (and the unload it causes) is not blocked again.
  const leavingRef = useRef(false);

  useEffect(() => {
    if (!active) return;

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (leavingRef.current) return;
      event.preventDefault();
      event.returnValue = ""; // legacy browsers need a value to show their own prompt
    };

    const onClick = (event: MouseEvent) => {
      if (leavingRef.current) return;
      const start = event.target instanceof Element ? event.target : null;
      const el = start?.closest<HTMLElement>(GUARD_SELECTOR);
      if (!el) return;
      if (el instanceof HTMLAnchorElement) {
        const link = { href: el.href, target: el.getAttribute("target"), hasDownload: el.hasAttribute("download") };
        if (!shouldInterceptLinkClick(event, link, window.location.href)) return;
      } else if (event.button !== 0) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      pendingRef.current = { proceed: () => el.click(), rearm: false };
      setOpen(true);
    };

    const onPopState = () => {
      if (leavingRef.current) return;
      // The sentinel was popped: we are on the same screen again. Ask; Discard goes one more step back.
      pendingRef.current = { proceed: () => window.history.back(), rearm: true };
      setOpen(true);
    };

    // Sentinel entry (same URL, same state) so the first Back press only pops this entry.
    window.history.pushState(window.history.state, "");

    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
      leavingRef.current = false;
    };
  }, [active]);

  function confirm() {
    const pending = pendingRef.current;
    pendingRef.current = null;
    setOpen(false);
    if (!pending) return;
    leavingRef.current = true;
    pending.proceed();
  }

  function cancel() {
    const pending = pendingRef.current;
    pendingRef.current = null;
    setOpen(false);
    if (pending?.rearm) window.history.pushState(window.history.state, "");
  }

  return { open: open && active, confirm, cancel };
}
