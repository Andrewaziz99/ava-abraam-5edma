import { describe, expect, it } from "vitest";
import {
  CATEGORY_NAME_MAX,
  CLASS_NAME_MAX,
  isDuplicateName,
  isDocId,
  nameLength,
  normalizeName,
  sortByName,
  validateName,
} from "../../src/lib/names";

describe("validateName (class: 1..60 after trim)", () => {
  it.each(["A", "أسرة مارمرقس", "  Mark  ", "a".repeat(60), "م".repeat(60)])("accepts %j", (v) => {
    expect(validateName(v, CLASS_NAME_MAX)).toBeNull();
  });

  it.each(["", "   ", "\t\n"])("requires a name: %j", (v) => {
    expect(validateName(v, CLASS_NAME_MAX)).toBe("err.name.required");
  });

  it("rejects 61 characters", () => {
    expect(validateName("a".repeat(61), CLASS_NAME_MAX)).toBe("err.name.max");
    expect(validateName("م".repeat(61), CLASS_NAME_MAX)).toBe("err.name.max");
  });

  it("measures the trimmed value", () => {
    expect(validateName(` ${"a".repeat(60)} `, CLASS_NAME_MAX)).toBeNull();
  });

  it("counts an emoji as one character", () => {
    expect(nameLength("😀")).toBe(1);
    expect(validateName("😀".repeat(60), CLASS_NAME_MAX)).toBeNull();
    expect(validateName("😀".repeat(61), CLASS_NAME_MAX)).toBe("err.name.max");
  });
});

describe("normalizeName", () => {
  it("trims both ends and keeps inner spaces", () => {
    expect(normalizeName("  أسرة  مارمرقس \n")).toBe("أسرة  مارمرقس");
  });
});

describe("sortByName", () => {
  const item = (name: string) => ({ id: name, name });

  it("sorts A before B before C", () => {
    expect(sortByName([item("B"), item("C"), item("A")], "en").map((x) => x.name)).toEqual(["A", "B", "C"]);
  });

  it("ignores case in English", () => {
    expect(sortByName([item("b"), item("A"), item("c")], "en").map((x) => x.name)).toEqual(["A", "b", "c"]);
  });

  it("sorts Arabic names in alphabetical order", () => {
    const names = sortByName([item("جورجيوس"), item("أنطونيوس"), item("بولس")], "ar").map((x) => x.name);
    expect(names).toEqual(["أنطونيوس", "بولس", "جورجيوس"]);
  });

  it("does not mutate the input and keeps ties in input order", () => {
    const input = [{ id: "1", name: "a" }, { id: "2", name: "A" }, { id: "3", name: "0" }];
    const out = sortByName(input, "en");
    expect(out.map((x) => x.id)).toEqual(["3", "1", "2"]);
    expect(input.map((x) => x.id)).toEqual(["1", "2", "3"]);
  });

  it("returns an empty array for no items", () => {
    expect(sortByName([], "ar")).toEqual([]);
  });
});

describe("isDocId", () => {
  it.each(["abc123", "A".repeat(20), "a".repeat(40)])("accepts %j", (v) => {
    expect(isDocId(v)).toBe(true);
  });

  it.each(["", "a/b", "a_b", "a b", "..", "a".repeat(41), undefined, null, 5])("rejects %j", (v) => {
    expect(isDocId(v)).toBe(false);
  });
});

describe("category name (1..40, rules newNamed(40))", () => {
  it("accepts 40 and rejects 41 characters", () => {
    expect(validateName("a".repeat(40), CATEGORY_NAME_MAX)).toBeNull();
    expect(validateName("a".repeat(41), CATEGORY_NAME_MAX)).toBe("err.name.max");
  });
});

describe("isDuplicateName (BR-03)", () => {
  const list = [
    { id: "c1", name: "التسبحة" },
    { id: "c2", name: "Liturgy" },
  ];

  it("ignores surrounding whitespace", () => {
    expect(isDuplicateName(" التسبحة ", list)).toBe(true);
  });

  it("is case-insensitive", () => {
    expect(isDuplicateName("liturgy", list)).toBe(true);
    expect(isDuplicateName("LITURGY", list)).toBe(true);
  });

  it("allows a new name", () => {
    expect(isDuplicateName("Tasbeha", list)).toBe(false);
  });

  it("is false for an empty list", () => {
    expect(isDuplicateName("Liturgy", [])).toBe(false);
  });

  it("does not compare with the item being renamed", () => {
    expect(isDuplicateName("LITURGY", list, "c2")).toBe(false);
  });

  it("still catches another item when renaming", () => {
    expect(isDuplicateName("liturgy", list, "c1")).toBe(true);
  });

  it("does not treat inner whitespace differences as equal", () => {
    expect(isDuplicateName("Bible  study", [{ id: "x", name: "Bible study" }])).toBe(false);
  });
});
