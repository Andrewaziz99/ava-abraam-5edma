// Rules tests: classes/{classId} (REQ-006, REQ-008, BR-02, OQ-2). TC-017, TC-018.
import { assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import {
  addDoc,
  collection,
  deleteDoc,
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
import { ALICE, asAlice, asAnon, asBob, BOB, IDS, seed, setupEnv, without } from "./helpers";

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

const newClass = (over: Record<string, unknown> = {}) => ({
  name: "Grade 3 boys",
  ownerUid: ALICE,
  createdAt: serverTimestamp(),
  ...over,
});

describe("classes: owner", () => {
  it("can create a class with a valid shape (setDoc and addDoc)", async () => {
    const fs = asAlice(env);
    await assertSucceeds(setDoc(doc(fs, "classes/newClass1"), newClass()));
    await assertSucceeds(addDoc(collection(fs, "classes"), newClass()));
  });

  it("can get their own class", async () => {
    await assertSucceeds(getDoc(doc(asAlice(env), `classes/${IDS.classA}`)));
  });

  it("can list their classes when the query filters on ownerUid", async () => {
    const snap = await assertSucceeds(
      getDocs(query(collection(asAlice(env), "classes"), where("ownerUid", "==", ALICE))),
    );
    expect(snap.docs.map((d) => d.id)).toEqual([IDS.classA]);
  });

  it("cannot list classes without the ownerUid filter", async () => {
    await assertFails(getDocs(collection(asAlice(env), "classes")));
  });

  it("gets permission-denied for a class that does not exist (UI shows 'Class not found')", async () => {
    await assertFails(getDoc(doc(asAlice(env), "classes/doesNotExist")));
  });

  it("cannot rename a class (out of scope v0.1)", async () => {
    await assertFails(updateDoc(doc(asAlice(env), `classes/${IDS.classA}`), { name: "Renamed" }));
  });

  it("cannot change ownerUid of a class", async () => {
    await assertFails(updateDoc(doc(asAlice(env), `classes/${IDS.classA}`), { ownerUid: BOB }));
  });

  it("cannot delete a class (out of scope v0.1)", async () => {
    await assertFails(deleteDoc(doc(asAlice(env), `classes/${IDS.classA}`)));
  });
});

describe("classes: create validation", () => {
  const create = (data: Record<string, unknown>) =>
    setDoc(doc(asAlice(env), "classes/newClass2"), data);

  it("allows a 60-character name, including Arabic", async () => {
    await assertSucceeds(create(newClass({ name: "a".repeat(60) })));
    await assertSucceeds(
      setDoc(doc(asAlice(env), "classes/newClass3"), newClass({ name: "م".repeat(60) })),
    );
  });

  it("denies a 61-character name", async () => {
    await assertFails(create(newClass({ name: "a".repeat(61) })));
  });

  it("denies an empty or whitespace-only name", async () => {
    await assertFails(create(newClass({ name: "" })));
    await assertFails(create(newClass({ name: "   " })));
  });

  it("denies a non-string name", async () => {
    await assertFails(create(newClass({ name: 42 })));
  });

  it("denies a foreign ownerUid", async () => {
    await assertFails(create(newClass({ ownerUid: BOB })));
  });

  it("denies extra keys", async () => {
    await assertFails(create(newClass({ isAdmin: true })));
  });

  it("denies missing keys", async () => {
    await assertFails(create(without(newClass(), "createdAt")));
    await assertFails(create(without(newClass(), "ownerUid")));
    await assertFails(create(without(newClass(), "name")));
  });

  it("denies a client-chosen createdAt (must be serverTimestamp)", async () => {
    await assertFails(create(newClass({ createdAt: Timestamp.fromMillis(0) })));
  });
});

describe("classes: other user", () => {
  it("cannot get another user's class", async () => {
    await assertFails(getDoc(doc(asBob(env), `classes/${IDS.classA}`)));
  });

  it("cannot list another user's classes", async () => {
    await assertFails(
      getDocs(query(collection(asBob(env), "classes"), where("ownerUid", "==", ALICE))),
    );
  });

  it("cannot overwrite, update or delete another user's class", async () => {
    const fs = asBob(env);
    await assertFails(setDoc(doc(fs, `classes/${IDS.classA}`), newClass({ ownerUid: BOB })));
    await assertFails(updateDoc(doc(fs, `classes/${IDS.classA}`), { name: "Hacked" }));
    await assertFails(deleteDoc(doc(fs, `classes/${IDS.classA}`)));
  });
});

describe("classes: unauthenticated", () => {
  it("cannot get, list or create", async () => {
    const fs = asAnon(env);
    await assertFails(getDoc(doc(fs, `classes/${IDS.classA}`)));
    await assertFails(
      getDocs(query(collection(fs, "classes"), where("ownerUid", "==", ALICE))),
    );
    await assertFails(setDoc(doc(fs, "classes/anonClass"), newClass()));
  });
});

describe("default deny", () => {
  it("denies paths outside the data model", async () => {
    const fs = asAlice(env);
    await assertFails(setDoc(doc(fs, `users/${ALICE}`), { ownerUid: ALICE }));
    await assertFails(getDoc(doc(fs, `users/${ALICE}`)));
    await assertFails(
      setDoc(doc(fs, `classes/${IDS.classA}/notes/n1`), { ownerUid: ALICE, text: "x" }),
    );
  });
});
