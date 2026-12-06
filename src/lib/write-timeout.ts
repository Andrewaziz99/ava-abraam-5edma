// TEMPORARY (BUG-002, v0.1.1): a guard for Firestore writes made without a connection.
// With the memory cache a write promise never settles while offline, which left dialogs and buttons locked.
// This helper fails fast when the browser is offline and gives up waiting after WRITE_TIMEOUT_MS.
// The v0.2 offline work (CR-004, ADR-002) replaces it with a persistent local cache and an outbox; remove it then.
// Caveat: after a timeout the SDK may still deliver the write later (nothing is cancelled).

/** How long a single write may stay unanswered before the UI gets an error and unlocks. */
export const WRITE_TIMEOUT_MS = 15_000;

/** True when the browser reports no connection. Always false on the server. */
export function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

function unavailable(message: string): Error {
  // Same code the Firestore SDK uses, so `dataErrorKey` shows the "connection problem" message.
  return Object.assign(new Error(message), { code: "unavailable" });
}

/**
 * Runs `start()` and rejects with code `unavailable` when the browser is offline (nothing is started) or when
 * no answer arrives within `ms`. Pass a thunk so an offline check happens before the write is queued.
 */
export async function withWriteTimeout<T>(start: () => Promise<T>, ms: number = WRITE_TIMEOUT_MS): Promise<T> {
  if (isOffline()) throw unavailable("Offline");
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(unavailable("Write timed out")), ms);
  });
  try {
    return await Promise.race([start(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
