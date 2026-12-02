// Pure helpers for the floating "Install app" button (CR-006). No globals: callers pass the inputs in.

export const INSTALL_DISMISS_KEY = "5edma.installDismissedUntil";
export const INSTALL_DISMISS_MS = 7 * 24 * 60 * 60 * 1000;

/** Already running as an installed app: display-mode standalone (Chromium/Android) or navigator.standalone (iOS Safari). */
export function isStandalone(input: { displayModeStandalone: boolean; navigatorStandalone?: boolean }): boolean {
  return input.displayModeStandalone === true || input.navigatorStandalone === true;
}

/** iPhone/iPad/iPod, including iPadOS 13+ that reports itself as a Mac (MacIntel with a touch screen). */
export function isIos(input: { userAgent: string; platform: string; maxTouchPoints: number }): boolean {
  if (/iPhone|iPad|iPod/i.test(input.userAgent)) return true;
  return input.platform === "MacIntel" && input.maxTouchPoints > 1;
}

/** `stored` is the raw localStorage value (the "hidden until" epoch ms). Bad, missing or absurd values mean "not dismissed". */
export function isDismissed(now: number, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const until = Number(stored);
  if (!Number.isFinite(until)) return false;
  // A value further away than one dismissal window is corrupt (or the clock was changed): ignore it.
  if (until > now + INSTALL_DISMISS_MS) return false;
  return now < until;
}

/** The timestamp until which the button stays hidden after a dismissal at `now`. */
export function dismissUntil(now: number): number {
  return now + INSTALL_DISMISS_MS;
}
