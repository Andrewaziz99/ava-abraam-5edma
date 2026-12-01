import { describe, expect, it } from "vitest";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";

type Tree = { [key: string]: string | Tree };

function leaves(obj: Tree, prefix = ""): [string, string][] {
  return Object.entries(obj).flatMap(([k, v]): [string, string][] =>
    typeof v === "string" ? [[`${prefix}${k}`, v]] : leaves(v, `${prefix}${k}.`),
  );
}

// NFR-006: no missing or empty translation in either language.
describe("messages", () => {
  const arLeaves = leaves(ar);
  const enLeaves = leaves(en);

  it("ar and en have the same keys", () => {
    const sortedKeys = (l: [string, string][]) => l.map(([k]) => k).sort();
    expect(sortedKeys(arLeaves)).toEqual(sortedKeys(enLeaves));
  });

  it("has no empty strings", () => {
    for (const [key, value] of [...arLeaves, ...enLeaves]) {
      expect(value.trim(), key).not.toBe("");
    }
  });
});
