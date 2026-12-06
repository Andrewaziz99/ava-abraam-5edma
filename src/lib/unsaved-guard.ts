// Pure decisions for the unsaved-changes guard (BUG-001, REQ-032). No DOM access, so it is unit-testable.
// The hook that wires these to the browser is src/lib/use-unsaved-guard.ts.

/** Elements whose click may leave the screen: links, and anything marked `data-unsaved-guard` (e.g. Log out). */
export const GUARD_SELECTOR = "a[href], [data-unsaved-guard]";

export type ClickLike = {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
};

export type LinkLike = {
  /** The resolved absolute URL (`HTMLAnchorElement.href`). */
  href: string;
  /** The `target` attribute, or null. */
  target: string | null;
  hasDownload: boolean;
};

/**
 * True when a click on a link must be held back and confirmed: a plain primary-button click that would
 * replace the current screen with another same-origin page. Everything else is left alone:
 * modified clicks (new tab/window), `target=_blank`, downloads, other origins (the `beforeunload`
 * prompt covers real page unloads), and links to the very same page or only another #hash.
 */
export function shouldInterceptLinkClick(click: ClickLike, link: LinkLike, currentUrl: string): boolean {
  if (click.defaultPrevented || click.button !== 0) return false;
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return false;
  if (link.hasDownload) return false;
  if (link.target && link.target !== "_self") return false;

  let current: URL;
  let destination: URL;
  try {
    current = new URL(currentUrl);
    destination = new URL(link.href, current);
  } catch {
    return false;
  }
  if (destination.origin !== current.origin) return false;
  return !(destination.pathname === current.pathname && destination.search === current.search);
}
