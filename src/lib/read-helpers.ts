// Pure helpers for the offline-aware read side of the data layer (ADR-002 section 1, TASK-016a).
// No Firebase import, so everything here is unit-testable in the node environment.
import { sessionId, parseStoredMarks, type Marks } from "./attendance";
import { NOT_ON_DEVICE_CODE, errorCode } from "./errors";

/** Online reads wait this long for the server before answering from the local cache (ADR-002 section 1). */
export const SERVER_READ_TIMEOUT_MS = 4_000;

/** Errors from the server read that mean "the network is not usable"; the cache is tried instead. */
const FALLBACK_CODES: ReadonlySet<string> = new Set(["unavailable", "deadline-exceeded"]);

/** True for a Firestore error that means the network is down (not a rules or data error). */
export function isConnectivityError(error: unknown): boolean {
  return FALLBACK_CODES.has(errorCode(error));
}

/** The error thrown when something is not in the device cache and we cannot reach the server. */
export function notOnDeviceError(): Error {
  return Object.assign(new Error("Not saved on this device"), { code: NOT_ON_DEVICE_CODE });
}

/**
 * Where a read should be answered from.
 * "cache": the browser (or the sync layer) says we are offline, so go straight to the local cache.
 * "server-first": try the server, fall back to the cache after SERVER_READ_TIMEOUT_MS or on a connectivity error.
 */
export function chooseReadSource(offline: boolean): "cache" | "server-first" {
  return offline ? "cache" : "server-first";
}

export type ReadOps<T> = {
  /** The normal read (default source: server first, the SDK itself may fall back to the cache when it knows it is offline). */
  server: () => Promise<T>;
  /** A read answered from the local cache only. */
  cache: () => Promise<T>;
};

/**
 * Runs one read according to ADR-002 section 1:
 *  - offline: cache only;
 *  - online: server, but after `timeoutMs` (or on a connectivity error) the cache answers instead;
 *  - any other server error (permission-denied, ...) is rethrown unchanged, so "Class not found" keeps working.
 */
export async function readWithFallback<T>(
  ops: ReadOps<T>,
  options: { offline: boolean; timeoutMs?: number },
): Promise<T> {
  if (chooseReadSource(options.offline) === "cache") return ops.cache();

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<{ done: false }>((resolve) => {
    timer = setTimeout(() => resolve({ done: false }), options.timeoutMs ?? SERVER_READ_TIMEOUT_MS);
  });
  const server = (async () => ops.server())().then((value) => ({ done: true as const, value }));
  // If the timeout wins, a later server failure must not become an unhandled rejection.
  server.catch(() => undefined);

  try {
    const winner = await Promise.race([server, timeout]);
    if (winner.done) return winner.value;
  } catch (error) {
    if (!isConnectivityError(error)) throw error;
  } finally {
    clearTimeout(timer);
  }
  return ops.cache();
}

/** Converts a cache miss (`unavailable` from getDocFromCache) into the "not saved on this device" error. */
export function cacheMissToNotOnDevice(error: unknown): never {
  if (isConnectivityError(error)) throw notOnDeviceError();
  throw error;
}

// ---------------------------------------------------------------------------------------------------------
// Attendance load by date (CR-005): ONE query by class + date instead of one getDoc per category.

/** Constraint descriptors of the single "sessions of one date" query. Equality only: no composite index. */
export type SessionsByDateQuery = {
  path: readonly ["classes", string, "sessions"];
  where: readonly (readonly [string, "==", string])[];
};

/**
 * The shape of the attendance-load query: `classes/{classId}/sessions` where `ownerUid == uid` and `date == date`.
 * Two equality filters are answered by Firestore's built-in single-field indexes (merge join), so
 * `firestore.indexes.json` needs no entry. `ownerUid ==` is also what the list rule requires.
 */
export function sessionsByDateQuery(classId: string, uid: string, date: string): SessionsByDateQuery {
  return {
    path: ["classes", classId, "sessions"] as const,
    where: [
      ["ownerUid", "==", uid],
      ["date", "==", date],
    ],
  };
}

/**
 * Maps the documents returned by that query to `categoryId -> saved marks | null` for the given categories.
 * Matched by document id (`{categoryId}_{date}`, the rules guarantee it), so a stray document never leaks in.
 * Categories without a document get null, so `buildGrid` is unchanged. Extra documents (deleted categories)
 * are ignored.
 */
export function pickExistingSessions(
  categoryIds: readonly string[],
  date: string,
  docs: readonly { id: string; marks: unknown }[],
): Record<string, Marks | null> {
  const byId = new Map(docs.map((d) => [d.id, d.marks] as const));
  const out: Record<string, Marks | null> = {};
  for (const categoryId of new Set(categoryIds)) {
    const id = sessionId(categoryId, date);
    out[categoryId] = byId.has(id) ? (parseStoredMarks(byId.get(id)) ?? {}) : null;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------
// Warm-up (ADR-002 section 1): after login and on each online launch, at most once per 12 h per class.

export const WARM_UP_INTERVAL_MS = 12 * 60 * 60 * 1000;
export const WARM_UP_DAYS = 90;
/** localStorage key holding a JSON map `{ [classId]: warmedAtEpochMs }`. Cleared on logout (TASK-021). */
export const WARMED_AT_KEY = "5edma.warmedAt";

/** `YYYY-MM-DD` shifted by `days` (negative = earlier), pure calendar arithmetic in UTC. */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** The sessions range warmed per class: the last `days` days up to and including `today`. */
export function warmUpRange(today: string, days: number = WARM_UP_DAYS): { from: string; to: string } {
  return { from: addDays(today, -(days - 1)), to: today };
}

export type WarmedAtMap = Record<string, number>;

/** Parses the stored map defensively; anything unexpected gives an empty map (warm everything). */
export function parseWarmedAt(raw: string | null): WarmedAtMap {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
    const out: WarmedAtMap = {};
    for (const [k, v] of Object.entries(value)) {
      if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

/** True when the class was never warmed, or last warmed 12 h ago or more (or the stored time is in the future). */
export function isWarmDue(map: Readonly<WarmedAtMap>, classId: string, now: number): boolean {
  const at = map[classId];
  if (at === undefined) return true;
  if (at > now) return true;
  return now - at >= WARM_UP_INTERVAL_MS;
}

/** The map with `classId` stamped at `now` (the input is not mutated). */
export function markWarmed(map: Readonly<WarmedAtMap>, classId: string, now: number): WarmedAtMap {
  return { ...map, [classId]: now };
}
