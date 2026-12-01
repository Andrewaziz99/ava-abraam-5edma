// Shared setup for Firestore rules tests (TASK-004). Run with `npm run test:rules`.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, setDoc, Timestamp, type Firestore } from "firebase/firestore";

/** demo-* project IDs never reach a real Firebase project. */
export const PROJECT_ID = "demo-5edma";

export const ALICE = "alice";
export const BOB = "bob";

/** A date that is always in the past and already has a seeded session. */
export const PAST_DATE = "2026-11-29";

/** Seeded document IDs. Category IDs are alphanumeric like Firestore auto-IDs. */
export const IDS = {
  classA: "classA", // Alice's class
  classB: "classB", // Bob's class
  memA: "memA", // member of classA
  catA: "catA", // category of classA
  catB: "catB", // category of classB
  sessA: `catA_${PAST_DATE}`, // session of classA
} as const;

export async function setupEnv(): Promise<RulesTestEnvironment> {
  // Host/port come from FIRESTORE_EMULATOR_HOST, which `firebase emulators:exec` sets.
  return initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8"),
    },
  });
}

/**
 * The test context returns the compat Firestore type; the modular API accepts it at runtime
 * (it unwraps the delegate), so only the static type needs adjusting.
 */
export function db(ctx: RulesTestContext): Firestore {
  return ctx.firestore() as unknown as Firestore;
}

export function asAlice(env: RulesTestEnvironment): Firestore {
  return db(env.authenticatedContext(ALICE));
}

export function asBob(env: RulesTestEnvironment): Firestore {
  return db(env.authenticatedContext(BOB));
}

export function asAnon(env: RulesTestEnvironment): Firestore {
  return db(env.unauthenticatedContext());
}

/** Copy of `obj` without `key` (for "missing field" cases). */
export function without<T extends object>(obj: T, key: keyof T): Partial<T> {
  const copy: Partial<T> = { ...obj };
  delete copy[key];
  return copy;
}

/** Seeds one class per user plus Alice's member, category and session, bypassing rules. */
export async function seed(env: RulesTestEnvironment): Promise<void> {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const fs = db(ctx);
    const createdAt = Timestamp.now();
    await setDoc(doc(fs, `classes/${IDS.classA}`), {
      name: "Alice class",
      ownerUid: ALICE,
      createdAt,
    });
    await setDoc(doc(fs, `classes/${IDS.classB}`), {
      name: "Bob class",
      ownerUid: BOB,
      createdAt,
    });
    await setDoc(doc(fs, `classes/${IDS.classA}/members/${IDS.memA}`), {
      name: "Mina",
      ownerUid: ALICE,
      createdAt,
    });
    await setDoc(doc(fs, `classes/${IDS.classA}/categories/${IDS.catA}`), {
      name: "Mass",
      ownerUid: ALICE,
      createdAt,
    });
    await setDoc(doc(fs, `classes/${IDS.classB}/categories/${IDS.catB}`), {
      name: "Meeting",
      ownerUid: BOB,
      createdAt,
    });
    await setDoc(doc(fs, `classes/${IDS.classA}/sessions/${IDS.sessA}`), {
      ownerUid: ALICE,
      categoryId: IDS.catA,
      date: PAST_DATE,
      marks: { [IDS.memA]: true },
      updatedAt: createdAt,
    });
  });
}
