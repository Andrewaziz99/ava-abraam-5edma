// Cache warm-up (ADR-002 section 1, TASK-016a). The Firestore cache only holds what was read while online, so after
// login and on each online launch we read, per class, the members, the categories and the last 90 days of sessions.
// Those reads go through the SDK's default source and therefore fill the persistent cache. Best effort: it never
// throws, a failed class is simply retried on the next call. At most once per 12 h per class.
//
// Call it (see dev-log for the wiring snippet): `void warmUp(user.uid)` once the user is signed in and the
// storage-ready gate has passed. It is safe to call more than once; concurrent calls share one run.
import { collection, getDocs, query, where } from "firebase/firestore";
import { todayCairo } from "../dates";
import { getFirebase } from "../firebase";
import { isDocId } from "../names";
import {
  WARMED_AT_KEY,
  isWarmDue,
  markWarmed,
  parseWarmedAt,
  warmUpRange,
  type WarmedAtMap,
} from "../read-helpers";
import { isReadOffline } from "./read";

export type WarmUpResult = {
  /** True when nothing was attempted because the device is offline or Firebase is unavailable. */
  skippedAll: boolean;
  /** Classes found (0 when the class list could not be read). */
  classes: number;
  /** Classes warmed in this run. */
  warmed: number;
  /** Classes skipped because they were warmed less than 12 h ago. */
  fresh: number;
  /** Classes (or the class list) whose reads failed. */
  failed: number;
};

const EMPTY: WarmUpResult = { skippedAll: true, classes: 0, warmed: 0, fresh: 0, failed: 0 };

function loadWarmed(): WarmedAtMap {
  try {
    return parseWarmedAt(localStorage.getItem(WARMED_AT_KEY));
  } catch {
    return {};
  }
}

function saveWarmed(map: WarmedAtMap): void {
  try {
    localStorage.setItem(WARMED_AT_KEY, JSON.stringify(map));
  } catch {
    // Storage full or blocked: the next launch just warms again.
  }
}

let running: Promise<WarmUpResult> | null = null;

/**
 * Reads members, categories and the last 90 days of sessions of every class of `uid` from the server, so the
 * persistent cache can answer them offline. Resolves with a summary; never rejects.
 * Cost: about 3 queries per class (one range query for the sessions).
 */
export function warmUp(uid: string, options: { now?: number } = {}): Promise<WarmUpResult> {
  if (running) return running;
  running = run(uid, options.now ?? Date.now()).finally(() => {
    running = null;
  });
  return running;
}

async function run(uid: string, now: number): Promise<WarmUpResult> {
  if (typeof window === "undefined" || isReadOffline()) return EMPTY;
  const db = getFirebase()?.db;
  if (!db) return EMPTY;

  const result: WarmUpResult = { skippedAll: false, classes: 0, warmed: 0, fresh: 0, failed: 0 };
  let classIds: string[];
  try {
    const snap = await getDocs(query(collection(db, "classes"), where("ownerUid", "==", uid)));
    classIds = snap.docs.map((d) => d.id).filter(isDocId);
  } catch {
    result.failed += 1;
    return result;
  }
  result.classes = classIds.length;

  const range = warmUpRange(todayCairo(new Date(now)));
  let warmedAt = loadWarmed();
  for (const classId of classIds) {
    if (!isWarmDue(warmedAt, classId, now)) {
      result.fresh += 1;
      continue;
    }
    try {
      await Promise.all([
        getDocs(query(collection(db, "classes", classId, "members"), where("ownerUid", "==", uid))),
        getDocs(query(collection(db, "classes", classId, "categories"), where("ownerUid", "==", uid))),
        getDocs(
          query(
            collection(db, "classes", classId, "sessions"),
            where("ownerUid", "==", uid),
            where("date", ">=", range.from),
            where("date", "<=", range.to),
          ),
        ),
      ]);
      warmedAt = markWarmed(warmedAt, classId, now);
      saveWarmed(warmedAt);
      result.warmed += 1;
    } catch {
      result.failed += 1;
    }
  }
  return result;
}
