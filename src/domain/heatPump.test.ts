import { describe, expect, it } from "vitest";
import {
  availableCapacityKw,
  boilerGasKwh,
  calibrateCarnotEfficiency,
  carnotEfficiencyFromCop,
  cop,
  coverageShare,
  dispatchHour,
  heatingCurveC,
  ratedCapacityKw,
  seasonalPerformanceFactor,
} from "./heatPump";

const curve = { designOutdoorTempC: -12, designSupplyTempC: 70, heatingLimitC: 15, flowTempMinC: 30 };

describe("formula: heatingCurve", () => {
  it("returns the design supply temperature at the design outdoor temperature", () => {
    expect(heatingCurveC(-12, curve)).toBe(70);
  });

  it("returns the minimum supply temperature at the heating limit", () => {
    expect(heatingCurveC(15, curve)).toBe(30);
  });

  it("interpolates linearly in between", () => {
    // halfway: θ = 1.5 °C → 50 °C
    expect(heatingCurveC(1.5, curve)).toBeCloseTo(50, 12);
  });

  it("clamps below the design temperature and above the heating limit", () => {
    expect(heatingCurveC(-20, curve)).toBe(70);
    expect(heatingCurveC(25, curve)).toBe(30);
  });

  it("falls monotonically as it gets warmer", () => {
    expect(heatingCurveC(0, curve)).toBeGreaterThan(heatingCurveC(5, curve));
  });
});

describe("formula: cop", () => {
  it("is η_C · T_sink / (T_sink − T_source) in kelvin", () => {
    // 0.45 · 308.15 / 33 = 4.2020…
    expect(cop(35, 2, 0.45)).toBeCloseTo((0.45 * 308.15) / 33, 12);
  });

  it("clamps to 7 for a small lift", () => {
    expect(cop(35, 33, 0.45)).toBe(7);
  });

  it("clamps to 1 for an extreme lift", () => {
    expect(cop(80, -60, 0.3)).toBe(1);
  });

  it("returns the maximum when the source is warmer than the sink", () => {
    expect(cop(30, 35, 0.45)).toBe(7);
  });

  it("falls when the supply temperature rises (monotonic)", () => {
    expect(cop(55, 2, 0.45)).toBeLessThan(cop(35, 2, 0.45));
  });

  it("rises when the source gets warmer (monotonic)", () => {
    expect(cop(45, 7, 0.45)).toBeGreaterThan(cop(45, -7, 0.45));
  });
});

describe("formula: carnotCalibration", () => {
  it("inverts the COP formula", () => {
    const eta = carnotEfficiencyFromCop(cop(35, 7, 0.42), 35, 7);
    expect(eta).toBeCloseTo(0.42, 12);
  });

  it("averages several datasheet points", () => {
    const points = [
      { sourceTempC: 2, sinkTempC: 35, cop: cop(35, 2, 0.4) },
      { sourceTempC: 7, sinkTempC: 35, cop: cop(35, 7, 0.5) },
    ];
    expect(calibrateCarnotEfficiency(points)).toBeCloseTo(0.45, 12);
  });

  it("rejects an empty datasheet", () => {
    expect(() => calibrateCarnotEfficiency([])).toThrow(RangeError);
  });
});

describe("formula: capacity", () => {
  it("equals P_rated at the A7 rating point", () => {
    expect(availableCapacityKw(100, 7, 0.025)).toBe(100);
  });

  it("drops by k per kelvin below 7 °C", () => {
    expect(availableCapacityKw(100, -5, 0.025)).toBeCloseTo(70, 12);
  });

  it("never becomes negative", () => {
    expect(availableCapacityKw(100, -60, 0.025)).toBe(0);
  });
});

describe("formula: sizing", () => {
  it("matches the demand exactly at the bivalence point", () => {
    const rated = ratedCapacityKw(70, -5, 0.025);
    expect(rated).toBeCloseTo(100, 12);
    expect(availableCapacityKw(rated, -5, 0.025)).toBeCloseTo(70, 12);
  });

  it("equals the demand when capacity does not depend on temperature", () => {
    expect(ratedCapacityKw(55, -5, 0)).toBe(55);
  });

  it("rejects a slope that makes capacity non-positive", () => {
    expect(() => ratedCapacityKw(50, -50, 0.025)).toThrow(RangeError);
  });
});

describe("formula: dispatch", () => {
  const base = { spaceHeatKwh: 50, dhwKwh: 10, capacityKw: 100, flowTempC: 45, dhwTempC: 55, maxSupplyTempC: 65, copSpace: 3, copDhw: 2 };

  it("covers all heat when capacity suffices", () => {
    const d = dispatchHour(base);
    expect(d.hpHeatKwh).toBe(60);
    expect(d.boilerHeatKwh).toBe(0);
  });

  it("caps the heat pump at its capacity and hands the rest to the boiler", () => {
    const d = dispatchHour({ ...base, capacityKw: 40 });
    expect(d.hpSpaceKwh).toBe(40);
    expect(d.hpDhwKwh).toBe(0);
    expect(d.boilerHeatKwh).toBe(20);
  });

  it("serves hot water with the capacity left after space heat", () => {
    const d = dispatchHour({ ...base, capacityKw: 55 });
    expect(d.hpDhwKwh).toBe(5);
    expect(d.boilerHeatKwh).toBe(5);
  });

  it("switches space heating off when the flow temperature exceeds the maximum", () => {
    const d = dispatchHour({ ...base, flowTempC: 70 });
    expect(d.hpSpaceKwh).toBe(0);
    expect(d.hpDhwKwh).toBe(10);
    expect(d.boilerHeatKwh).toBe(50);
  });

  it("switches hot water off when the DHW temperature exceeds the maximum", () => {
    const d = dispatchHour({ ...base, dhwTempC: 70 });
    expect(d.hpDhwKwh).toBe(0);
    expect(d.boilerHeatKwh).toBe(10);
  });

  it("conserves energy: heat pump + boiler = demand", () => {
    const d = dispatchHour({ ...base, capacityKw: 33 });
    expect(d.hpHeatKwh + d.boilerHeatKwh).toBeCloseTo(60, 12);
  });

  it("is idle without demand", () => {
    const d = dispatchHour({ ...base, spaceHeatKwh: 0, dhwKwh: 0 });
    expect(d.hpHeatKwh).toBe(0);
    expect(d.hpElectricityKwh).toBe(0);
  });
});

describe("formula: hpElectricity", () => {
  it("divides each service's heat by its own COP", () => {
    const d = dispatchHour({ spaceHeatKwh: 30, dhwKwh: 10, capacityKw: 100, flowTempC: 40, dhwTempC: 55, maxSupplyTempC: 65, copSpace: 3, copDhw: 2 });
    expect(d.hpElectricityKwh).toBeCloseTo(30 / 3 + 10 / 2, 12);
  });
});

describe("formula: coverage", () => {
  it("is Σ Q_HP / Σ Φ", () => {
    expect(coverageShare(900, 1000)).toBeCloseTo(0.9, 12);
  });

  it("is zero without heat demand", () => {
    expect(coverageShare(0, 0)).toBe(0);
  });
});

describe("formula: jaz", () => {
  it("is Σ Q_HP / Σ W_el", () => {
    expect(seasonalPerformanceFactor(3200, 1000)).toBeCloseTo(3.2, 12);
  });

  it("is null when the heat pump never runs", () => {
    expect(seasonalPerformanceFactor(0, 0)).toBeNull();
  });
});

describe("formula: boilerGas", () => {
  it("divides boiler heat by boiler efficiency", () => {
    expect(boilerGasKwh(900, 0.9)).toBeCloseTo(1000, 12);
  });

  it("is zero when the heat pump covers everything", () => {
    expect(boilerGasKwh(0, 0.9)).toBe(0);
  });
});
