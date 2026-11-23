import { describe, expect, it } from "vitest";
import { ASSUMPTION_GROUPS, ASSUMPTION_KEYS, ASSUMPTIONS, assumptionOverridesSchema, assumptionSpec, defaultAssumptions, resolveAssumptions } from "./assumptions";
import { FORMULA_KEYS, FORMULA_SECTIONS, FORMULAS } from "./formulas";

describe("assumptions registry", () => {
  it("has a default inside its own range and a source for every parameter", () => {
    for (const key of ASSUMPTION_KEYS) {
      const spec = assumptionSpec(key);
      expect(spec.defaultValue, key).toBeGreaterThanOrEqual(spec.min);
      expect(spec.defaultValue, key).toBeLessThanOrEqual(spec.max);
      expect(spec.source.length, key).toBeGreaterThan(0);
    }
  });

  it("puts every parameter in a known group", () => {
    const groups = new Set<string>(ASSUMPTION_GROUPS.map((g) => g.id));
    for (const key of ASSUMPTION_KEYS) expect(groups.has(ASSUMPTIONS[key].group), key).toBe(true);
  });

  it("validates the defaults", () => {
    expect(resolveAssumptions()).toEqual(defaultAssumptions());
  });

  it("merges a partial override", () => {
    expect(resolveAssumptions({ bivalencePointC: -2 }).bivalencePointC).toBe(-2);
  });

  it("rejects values outside the range", () => {
    expect(() => resolveAssumptions({ carnotEfficiency: 0.9 })).toThrow();
  });

  it("rejects unknown keys", () => {
    expect(assumptionOverridesSchema.safeParse({ notAParameter: 1 }).success).toBe(false);
  });
});

describe("formula registry", () => {
  it("documents every formula with a section, a rule and its implementation", () => {
    const sections = new Set<string>(FORMULA_SECTIONS.map((s) => s.id));
    for (const key of FORMULA_KEYS) {
      expect(sections.has(FORMULAS[key].section), key).toBe(true);
      expect(FORMULAS[key].formula.length, key).toBeGreaterThan(5);
      expect(FORMULAS[key].implementation, key).toMatch(/\.ts/);
    }
  });
});
