import { describe, expect, it } from "vitest";
import { DEFAULT_CATEGORIES } from "./constants";
import { guessCategory } from "./guessCategory";

const cats = DEFAULT_CATEGORIES.map((c, i) => ({ id: String(i), name: c.name }));
const g = (t: string) => guessCategory(t, cats)?.name ?? null;

describe("guessCategory", () => {
  it("files the user's real tasks under Core CS, not DSA", () => {
    expect(g("Rivision of Dbms studied till now")).toBe("Core CS Subjects");
    expect(g("Rivision of Os studied till now")).toBe("Core CS Subjects");
    expect(g("Oops revison and completing till the abstraction")).toBe("Core CS Subjects");
  });
  it("recognises other subjects", () => {
    expect(g("Solve 3 DP problems")).toBe("DSA / Problem Solving");
    expect(g("Quant: percentages practice")).toBe("Aptitude & Logical Reasoning");
    expect(g("Update resume and apply on LinkedIn")).toBe("Resume & Applications");
    expect(g("Mock HR answers")).toBe("Interview Preparation");
    expect(g("Full mock test")).toBe("Revision & Mock Tests");
    expect(g("Build the React project")).toBe("Programming / Development");
  });
  it("does not match inside other words", () => {
    expect(g("Cost analysis")).toBeNull(); // "os" inside "cost"
    expect(g("Go for a walk")).toBeNull();
  });
  it("prefers a category name written in the title (custom categories)", () => {
    const custom = [...cats, { id: "x", name: "Machine Learning" }];
    expect(guessCategory("machine learning notes", custom)?.id).toBe("x");
  });
  it("returns null for empty input or no categories", () => {
    expect(g("   ")).toBeNull();
    expect(guessCategory("dbms", [])).toBeNull();
  });
});
