import { describe, expect, it } from "vitest";
import { co2AfterT, co2BeforeT, co2Reduction, tonnes } from "./co2";
import { assignWave, waveReason } from "./waves";

const ef = { gas: 0.201, grid: 0.38 };

describe("formula: co2Before", () => {
  it("converts kWh and t/MWh to tonnes", () => {
    expect(tonnes(1000, 0.201)).toBeCloseTo(0.201, 12);
  });

  it("adds boiler gas for all heat and grid electricity for the building", () => {
    // 900 MWh heat / 0.9 = 1000 MWh gas → 201 t; 500 MWh electricity → 190 t
    expect(co2BeforeT(900_000, 0.9, 500_000, ef)).toBeCloseTo(391, 9);
  });
});

describe("formula: co2After", () => {
  it("adds remaining boiler gas and grid import", () => {
    expect(co2AfterT(100_000, 600_000, ef)).toBeCloseTo(20.1 + 228, 9);
  });

  it("is zero with neither gas nor grid import", () => {
    expect(co2AfterT(0, 0, ef)).toBe(0);
  });
});

describe("formula: co2Reduction", () => {
  it("is 1 − after ÷ before", () => {
    expect(co2Reduction(400, 100)).toBeCloseTo(0.75, 12);
  });

  it("is zero without baseline emissions", () => {
    expect(co2Reduction(0, 0)).toBe(0);
  });

  it("is negative when emissions rise", () => {
    expect(co2Reduction(100, 120)).toBeCloseTo(-0.2, 12);
  });
});

const rules = { wave1MinCoverage: 0.85, wave1MinJaz: 2.8, wave1MinCo2Reduction: 0.5, wave2MinJaz: 2.5 };

describe("formula: waves", () => {
  it("assigns Welle 1 when all three criteria hold", () => {
    expect(assignWave({ coverage: 0.9, jaz: 3.0, co2Reduction: 0.55 }, rules)).toBe("welle1");
  });

  it("includes the thresholds themselves", () => {
    expect(assignWave({ coverage: 0.85, jaz: 2.8, co2Reduction: 0.5 }, rules)).toBe("welle1");
  });

  it("assigns Welle 2 when only the JAZ criterion of Welle 2 holds", () => {
    expect(assignWave({ coverage: 0.9, jaz: 3.0, co2Reduction: 0.3 }, rules)).toBe("welle2");
    expect(assignWave({ coverage: 0.5, jaz: 2.6, co2Reduction: 0.6 }, rules)).toBe("welle2");
  });

  it("assigns Prüfen below the Welle 2 JAZ", () => {
    expect(assignWave({ coverage: 0.95, jaz: 2.4, co2Reduction: 0.6 }, rules)).toBe("pruefen");
  });

  it("treats a heat pump that never runs as Prüfen", () => {
    expect(assignWave({ coverage: 0, jaz: null, co2Reduction: 0 }, rules)).toBe("pruefen");
  });

  it("explains which Welle 1 criteria are missed", () => {
    expect(waveReason({ coverage: 0.8, jaz: 3.0, co2Reduction: 0.3 }, rules)).toBe("Below Welle 1 on coverage, CO₂ reduction");
    expect(waveReason({ coverage: 0.9, jaz: 3.0, co2Reduction: 0.6 }, rules)).toBe("Meets all Welle 1 criteria");
    expect(waveReason({ coverage: 0.9, jaz: 2.0, co2Reduction: 0.6 }, rules)).toMatch(/review supply temperatures/);
  });
});
