// Cache-aware reads (ADR-002 section 1, TASK-016a). Every one-shot read in the data layer goes through here.
// Offline: answered from the Firestore local cache. Online: server first, with a ~4 s fallback to the cache.
// A query the cache cannot answer returns an empty result (SDK behaviour); a document that is not cached
// fails with NOT_ON_DEVICE_CODE, which pages show as "not saved on this device" (not "Class not found").
import {
  getDoc,
  getDocFromCache,
  getDocs,
  getDocsFromCache,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type Query,
  type QuerySnapshot,
} from "firebase/firestore";
import { cacheMissToNotOnDevice, readWithFallback } from "../read-helpers";

let connectivityProbe: (() => boolean) | null = null;

/**
 * Lets the sync layer (TASK-015) say "the SDK is offline" in addition to the browser flag, e.g.
 * `setOfflineProbe(() => syncState === "offline")`. Pass null to remove it. Optional: without it the
 * browser flag and the 4 s fallback are enough.
 */
export function setOfflineProbe(probe: (() => boolean) | null): void {
  connectivityProbe = probe;
}

/** True when reads should go straight to the cache. */
export function isReadOffline(): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  return connectivityProbe?.() ?? false;
}

/** `getDocs` that never waits long for a dead network: cache offline, server then cache online. */
export function readDocs<T = DocumentData>(q: Query<T>): Promise<QuerySnapshot<T>> {
  return readWithFallback(
    { server: () => getDocs(q), cache: () => getDocsFromCache(q) },
    { offline: isReadOffline() },
  );
}

/**
 * `getDoc` with the same source rules. A document that is not in the cache while the server is unreachable
 * throws an error with code NOT_ON_DEVICE_CODE (map it with `dataErrorKey`).
 */
export function readDoc<T = DocumentData>(ref: DocumentReference<T>): Promise<DocumentSnapshot<T>> {
  return readWithFallback(
    {
      server: () => getDoc(ref),
      cache: async () => {
        try {
          return await getDocFromCache(ref);
        } catch (error) {
          return cacheMissToNotOnDevice(error);
        }
      },
    },
    { offline: isReadOffline() },
  );
}
