// Rules tests: classes/{classId}/sessions/{categoryId}_{date}
// (REQ-008, REQ-016…021, BR-02, BR-04, BR-07, BR-08). TC-017, TC-018, TC-033 (rules part).
import { assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import {
  collection,
  collectionGroup,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { todayCairo } from "../../src/lib/dates";
import {
  ALICE,
  asAlice,
  asAnon,
  asBob,
  BOB,
  db,
  IDS,
  PAST_DATE,
  seed,
  setupEnv,
  without,
} from "./helpers";

/**
 * The rules reject future dates with int()/timestamp.date() (architecture §3.2).
 * If that check ever has to be replaced by the documented regex-only fallback, set this to false:
 * the future-date cases are then skipped and the client-side block (TASK-008) is the only guard.
 */
const FUTURE_DATE_CHECK_IN_RULES = true;

const DAY_MS = 24 * 60 * 60 * 1000;
/** A past date with no seeded session. */
const NEW_DATE = "2026-11-22";

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await setupEnv();
});
afterAll(async () => {
  await env.cleanup();
});
beforeEach(async () => {
  await env.clearFirestore();
  await seed(env);
});

const sessionsPath = `classes/${IDS.classA}/sessions`;
const existingPath = `${sessionsPath}/${IDS.sessA}`;

const newSession = (over: Record<string, unknown> = {}) => ({
  ownerUid: ALICE,
  categoryId: IDS.catA,
  date: NEW_DATE,
  marks: { [IDS.memA]: true, memB: false },
  updatedAt: serverTimestamp(),
  ...over,
});

/** Writes `data` to the ID the client would use: {categoryId}_{date}. */
const createAsAlice = (data: Record<string, unknown>, id?: string) =>
  setDoc(doc(asAlice(env), `${sessionsPath}/${id ?? `${data.categoryId}_${data.date}`}`), data);

describe("sessions: owner", () => {
  it("can save a new session for a past date", async () => {
    await assertSucceeds(createAsAlice(newSession()));
  });

  it("can save a session for today (Cairo)", async () => {
    await assertSucceeds(createAsAlice(newSession({ date: todayCairo() })));
  });

  it("can save a session with no marks (no members yet)", async () => {
    await assertSucceeds(createAsAlice(newSession({ marks: {} })));
  });

  it("can getDoc a missing session in their own class (exists = false, not denied)", async () => {
    const snap = await assertSucceeds(
      getDoc(doc(asAlice(env), `${sessionsPath}/${IDS.catA}_2026-11-15`)),
    );
    expect(snap.exists()).toBe(false);
  });

  it("can get an existing session", async () => {
    const snap = await assertSucceeds(getDoc(doc(asAlice(env), existingPath)));
    expect(snap.data()?.marks).toEqual({ [IDS.memA]: true });
  });

  it("can run the dashboard queries (ownerUid + date range, optional categoryId)", async () => {
    const col = collection(asAlice(env), sessionsPath);
    const byRange = await assertSucceeds(
      getDocs(
        query(
          col,
          where("ownerUid", "==", ALICE),
          where("date", ">=", "2026-11-01"),
          where("date", "<=", "2026-11-30"),
        ),
      ),
    );
    expect(byRange.size).toBe(1);
    await assertSucceeds(
      getDocs(
        query(
          col,
          where("ownerUid", "==", ALICE),
          where("categoryId", "==", IDS.catA),
          where("date", ">=", "2026-11-01"),
          where("date", "<=", "2026-11-30"),
        ),
      ),
    );
  });

  it("cannot list without the ownerUid filter", async () => {
    await assertFails(getDocs(collection(asAlice(env), sessionsPath)));
  });

  it("can re-save (setDoc over an existing session) with new marks", async () => {
    await assertSucceeds(
      createAsAlice(newSession({ date: PAST_DATE, marks: { [IDS.memA]: false, memB: true } })),
    );
  });

  it("can remove one member's mark (member-delete cascade)", async () => {
    await assertSucceeds(
      updateDoc(doc(asAlice(env), existingPath), {
        [`marks.${IDS.memA}`]: deleteField(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it("can delete a session (category-delete cascade)", async () => {
    await assertSucceeds(deleteDoc(doc(asAlice(env), existingPath)));
  });
});

describe("sessions: create validation", () => {
  it("denies a foreign ownerUid", async () => {
    await assertFails(createAsAlice(newSession({ ownerUid: BOB })));
  });

  it("denies a category that does not exist in this class", async () => {
    await assertFails(createAsAlice(newSession({ categoryId: "missingCat" })));
    // Bob's category exists, but under Bob's class, not Alice's.
    await assertFails(createAsAlice(newSession({ categoryId: IDS.catB })));
  });

  it("denies extra keys", async () => {
    await assertFails(createAsAlice(newSession({ note: "x" })));
  });

  it("denies missing keys", async () => {
    await assertFails(createAsAlice(without(newSession(), "marks"), `${IDS.catA}_${NEW_DATE}`));
    await assertFails(
      createAsAlice(without(newSession(), "updatedAt"), `${IDS.catA}_${NEW_DATE}`),
    );
    await assertFails(
      createAsAlice(without(newSession(), "ownerUid"), `${IDS.catA}_${NEW_DATE}`),
    );
  });

  it("denies a client-chosen updatedAt", async () => {
    await assertFails(createAsAlice(newSession({ updatedAt: Timestamp.fromMillis(0) })));
  });

  it("denies non-boolean marks", async () => {
    await assertFails(createAsAlice(newSession({ marks: { [IDS.memA]: "yes" } })));
    await assertFails(createAsAlice(newSession({ marks: { [IDS.memA]: 1 } })));
    await assertFails(createAsAlice(newSession({ marks: { [IDS.memA]: null } })));
  });

  it("denies marks that are not a map", async () => {
    await assertFails(createAsAlice(newSession({ marks: [true, false] })));
    await assertFails(createAsAlice(newSession({ marks: "all present" })));
  });

  it("denies more than 500 marks", async () => {
    const marks = Object.fromEntries(Array.from({ length: 501 }, (_, i) => [`m${i}`, false]));
    await assertFails(createAsAlice(newSession({ marks })));
  });

  it("denies a session ID that is not {categoryId}_{date}", async () => {
    const data = newSession();
    await assertFails(createAsAlice(data, `${IDS.catA}-${NEW_DATE}`));
    await assertFails(createAsAlice(data, `${IDS.catA}_2026-11-21`));
    await assertFails(createAsAlice(data, "randomId123"));
  });

  it("denies a categoryId with characters outside [A-Za-z0-9], even if the category exists", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(db(ctx), `classes/${IDS.classA}/categories/cat_A`), {
        name: "Odd id",
        ownerUid: ALICE,
        createdAt: Timestamp.now(),
      });
    });
    await assertFails(createAsAlice(newSession({ categoryId: "cat_A" })));
  });

  it("denies malformed dates", async () => {
    for (const date of ["2026-1-5", "29/11/2026", "2026-13-01", "2026-11-32", "", "٢٠٢٦-١١-٢٢"]) {
      await assertFails(createAsAlice(newSession({ date })));
    }
    await assertFails(createAsAlice(newSession({ date: 20261122 }), `${IDS.catA}_20261122`));
  });

  it.runIf(FUTURE_DATE_CHECK_IN_RULES)("denies a future date (BR-07)", async () => {
    const inThreeDays = todayCairo(new Date(Date.now() + 3 * DAY_MS));
    await assertFails(createAsAlice(newSession({ date: inThreeDays })));
    await assertFails(createAsAlice(newSession({ date: "2999-01-01" })));
  });

  // Margin is +3 h (not +1 day): tomorrow in Cairo is denied. In the last hour of the Cairo day in winter
  // (21:00-24:00 UTC) the +3 h margin reaches the next UTC midnight, so skip then to avoid a flaky test.
  it.runIf(FUTURE_DATE_CHECK_IN_RULES && new Date().getUTCHours() < 21)(
    "denies tomorrow in Cairo (+3 h margin)",
    async () => {
      const tomorrow = todayCairo(new Date(Date.now() + DAY_MS));
      await assertFails(createAsAlice(newSession({ date: tomorrow })));
    },
  );
});

describe("sessions: update validation", () => {
  const ref = () => doc(asAlice(env), existingPath);

  it("denies changing ownerUid", async () => {
    await assertFails(updateDoc(ref(), { ownerUid: BOB, updatedAt: serverTimestamp() }));
  });

  it("denies changing date or categoryId", async () => {
    await assertFails(updateDoc(ref(), { date: NEW_DATE, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref(), { categoryId: "otherCat", updatedAt: serverTimestamp() }));
  });

  it("denies adding keys", async () => {
    await assertFails(updateDoc(ref(), { note: "x", updatedAt: serverTimestamp() }));
  });

  it("denies non-boolean marks on update", async () => {
    await assertFails(
      updateDoc(ref(), { [`marks.${IDS.memA}`]: "present", updatedAt: serverTimestamp() }),
    );
  });

  it("denies an update without a server updatedAt", async () => {
    await assertFails(updateDoc(ref(), { [`marks.${IDS.memA}`]: false }));
  });
});

describe("sessions: other user", () => {
  it("cannot get an existing or missing session in a foreign class", async () => {
    const fs = asBob(env);
    await assertFails(getDoc(doc(fs, existingPath)));
    await assertFails(getDoc(doc(fs, `${sessionsPath}/${IDS.catA}_2026-11-15`)));
  });

  it("cannot list a foreign class's sessions", async () => {
    await assertFails(
      getDocs(query(collection(asBob(env), sessionsPath), where("ownerUid", "==", ALICE))),
    );
  });

  it("cannot create in a foreign class, with either uid", async () => {
    const fs = asBob(env);
    const path = `${sessionsPath}/${IDS.catA}_${NEW_DATE}`;
    await assertFails(setDoc(doc(fs, path), newSession({ ownerUid: BOB })));
    await assertFails(setDoc(doc(fs, path), newSession({ ownerUid: ALICE })));
  });

  it("cannot overwrite, update or delete a foreign session", async () => {
    const fs = asBob(env);
    await assertFails(
      setDoc(doc(fs, existingPath), newSession({ ownerUid: BOB, date: PAST_DATE })),
    );
    await assertFails(
      updateDoc(doc(fs, existingPath), {
        [`marks.${IDS.memA}`]: false,
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(deleteDoc(doc(fs, existingPath)));
  });
});

describe("sessions: unauthenticated", () => {
  it("cannot get, list, create or delete", async () => {
    const fs = asAnon(env);
    await assertFails(getDoc(doc(fs, existingPath)));
    await assertFails(getDoc(doc(fs, `${sessionsPath}/${IDS.catA}_2026-11-15`)));
    await assertFails(
      getDocs(query(collection(fs, sessionsPath), where("ownerUid", "==", ALICE))),
    );
    await assertFails(setDoc(doc(fs, `${sessionsPath}/${IDS.catA}_${NEW_DATE}`), newSession()));
    await assertFails(deleteDoc(doc(fs, existingPath)));
  });
});

describe("sessions: collection-group queries", () => {
  it("are denied (no {path=**} match)", async () => {
    await assertFails(
      getDocs(query(collectionGroup(asAlice(env), "sessions"), where("ownerUid", "==", ALICE))),
    );
  });
});
