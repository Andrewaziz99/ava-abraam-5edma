// Rules tests: classes/{classId}/members and classes/{classId}/categories
// (REQ-008…015, BR-02, BR-10). Same rule shape, different name limits. TC-017, TC-018.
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

const cases: { collectionName: string; existingId: string; max: number }[] = [
  { collectionName: "members", existingId: IDS.memA, max: 80 },
  { collectionName: "categories", existingId: IDS.catA, max: 40 },
];

describe.each(cases)("$collectionName", ({ collectionName, existingId, max }) => {
  const colPath = `classes/${IDS.classA}/${collectionName}`;
  const existingPath = `${colPath}/${existingId}`;
  const newItem = (over: Record<string, unknown> = {}) => ({
    name: "New item",
    ownerUid: ALICE,
    createdAt: serverTimestamp(),
    ...over,
  });

  describe("owner", () => {
    it("can create in their own class", async () => {
      const fs = asAlice(env);
      await assertSucceeds(setDoc(doc(fs, `${colPath}/new1`), newItem()));
      await assertSucceeds(addDoc(collection(fs, colPath), newItem()));
    });

    it("can get and list (with the ownerUid filter)", async () => {
      const fs = asAlice(env);
      await assertSucceeds(getDoc(doc(fs, existingPath)));
      const snap = await assertSucceeds(
        getDocs(query(collection(fs, colPath), where("ownerUid", "==", ALICE))),
      );
      expect(snap.docs.map((d) => d.id)).toEqual([existingId]);
    });

    it("cannot list without the ownerUid filter", async () => {
      await assertFails(getDocs(collection(asAlice(env), colPath)));
    });

    it("can rename", async () => {
      await assertSucceeds(updateDoc(doc(asAlice(env), existingPath), { name: "Renamed" }));
    });

    it("can delete", async () => {
      await assertSucceeds(deleteDoc(doc(asAlice(env), existingPath)));
    });

    it("cannot create in a class that does not exist", async () => {
      await assertFails(
        setDoc(doc(asAlice(env), `classes/missingClass/${collectionName}/x1`), newItem()),
      );
    });
  });

  describe("create validation", () => {
    const create = (data: Record<string, unknown>) =>
      setDoc(doc(asAlice(env), `${colPath}/new2`), data);

    it(`allows a ${max}-character name, including Arabic`, async () => {
      await assertSucceeds(create(newItem({ name: "a".repeat(max) })));
      await assertSucceeds(
        setDoc(doc(asAlice(env), `${colPath}/new3`), newItem({ name: "م".repeat(max) })),
      );
    });

    it(`denies a ${max + 1}-character name`, async () => {
      await assertFails(create(newItem({ name: "a".repeat(max + 1) })));
    });

    it("denies an empty, whitespace-only or non-string name", async () => {
      await assertFails(create(newItem({ name: "" })));
      await assertFails(create(newItem({ name: "  " })));
      await assertFails(create(newItem({ name: ["x"] })));
    });

    it("denies a foreign ownerUid", async () => {
      await assertFails(create(newItem({ ownerUid: BOB })));
    });

    it("denies extra keys (members store the name only, BR-10)", async () => {
      await assertFails(create(newItem({ phone: "0100" })));
    });

    it("denies missing keys", async () => {
      await assertFails(create(without(newItem(), "createdAt")));
      await assertFails(create(without(newItem(), "ownerUid")));
    });

    it("denies a client-chosen createdAt", async () => {
      await assertFails(create(newItem({ createdAt: Timestamp.fromMillis(0) })));
    });
  });

  describe("update validation", () => {
    it("denies changing ownerUid", async () => {
      await assertFails(updateDoc(doc(asAlice(env), existingPath), { ownerUid: BOB }));
    });

    it("denies changing createdAt or adding keys", async () => {
      const ref = doc(asAlice(env), existingPath);
      await assertFails(updateDoc(ref, { createdAt: Timestamp.fromMillis(0) }));
      await assertFails(updateDoc(ref, { name: "Ok", extra: 1 }));
    });

    it(`denies a rename to an invalid name (empty or over ${max})`, async () => {
      const ref = doc(asAlice(env), existingPath);
      await assertFails(updateDoc(ref, { name: "" }));
      await assertFails(updateDoc(ref, { name: " " }));
      await assertFails(updateDoc(ref, { name: "a".repeat(max + 1) }));
    });
  });

  describe("other user", () => {
    it("cannot get or list", async () => {
      const fs = asBob(env);
      await assertFails(getDoc(doc(fs, existingPath)));
      await assertFails(getDocs(query(collection(fs, colPath), where("ownerUid", "==", ALICE))));
    });

    it("cannot rename, take over or delete", async () => {
      const ref = doc(asBob(env), existingPath);
      await assertFails(updateDoc(ref, { name: "Hacked" }));
      await assertFails(updateDoc(ref, { ownerUid: BOB }));
      await assertFails(deleteDoc(ref));
    });

    it("cannot create in a foreign class, with either uid", async () => {
      const fs = asBob(env);
      await assertFails(setDoc(doc(fs, `${colPath}/bob1`), newItem({ ownerUid: BOB })));
      await assertFails(setDoc(doc(fs, `${colPath}/bob2`), newItem({ ownerUid: ALICE })));
    });
  });

  describe("unauthenticated", () => {
    it("cannot get, list, create, update or delete", async () => {
      const fs = asAnon(env);
      await assertFails(getDoc(doc(fs, existingPath)));
      await assertFails(getDocs(query(collection(fs, colPath), where("ownerUid", "==", ALICE))));
      await assertFails(setDoc(doc(fs, `${colPath}/anon1`), newItem()));
      await assertFails(updateDoc(doc(fs, existingPath), { name: "x" }));
      await assertFails(deleteDoc(doc(fs, existingPath)));
    });
  });
});
