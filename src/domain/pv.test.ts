import { describe, expect, it } from "vitest";
import {
  acPowerKw,
  arrayOutputKw,
  dcPowerKw,
  effectiveIrradiance,
  iamBeam,
  iamGroundReflected,
  iamSkyDiffuse,
  installedCapacityKwp,
  moduleTempC,
  planeIrradiance,
  relativePower,
  specificYield,
} from "./pv";

const params = { systemLosses: 0.14, faimanU0: 26.9, faimanU1: 6.2, iamAr: 0.16 };

describe("formula: pvCapacity", () => {
  it("is roof area · usable share · power density", () => {
    expect(installedCapacityKwp(1000, 0.6, 0.12)).toBeCloseTo(72, 12);
  });

  it("is zero for an empty roof", () => {
    expect(installedCapacityKwp(0, 0.6, 0.12)).toBe(0);
  });
});

describe("formula: iam", () => {
  it("has no beam loss at normal incidence", () => {
    expect(iamBeam(1, 0.16)).toBeCloseTo(1, 12);
  });

  it("matches Martin & Ruiz at 60° incidence", () => {
    // (1 − e^(−0.5/0.16)) / (1 − e^(−6.25)) = 0.95600…
    expect(iamBeam(0.5, 0.16)).toBeCloseTo((1 - Math.exp(-0.5 / 0.16)) / (1 - Math.exp(-1 / 0.16)), 12);
  });

  it("drops monotonically with the incidence angle and is zero behind the plane", () => {
    expect(iamBeam(0.2, 0.16)).toBeLessThan(iamBeam(0.6, 0.16));
    expect(iamBeam(0, 0.16)).toBe(0);
    expect(iamBeam(-0.3, 0.16)).toBe(0);
  });

  it("loses a few percent of sky-diffuse light", () => {
    const f = iamSkyDiffuse(10, 0.16);
    expect(f).toBeGreaterThan(0.9);
    expect(f).toBeLessThan(1);
  });

  it("ignores ground reflection on a horizontal plane", () => {
    expect(iamGroundReflected(0, 0.16)).toBe(0);
    expect(iamGroundReflected(30, 0.16)).toBeGreaterThan(0);
  });

  it("weights each component with its own modifier", () => {
    const g = { beamWm2: 500, diffuseWm2: 200, reflectedWm2: 10 };
    const expected = 500 * iamBeam(0.8, 0.16) + 200 * iamSkyDiffuse(30, 0.16) + 10 * iamGroundReflected(30, 0.16);
    expect(effectiveIrradiance(g, 0.8, 30, 0.16)).toBeCloseTo(expected, 12);
  });

  it("derives the ground-reflected part as the remainder, never negative", () => {
    expect(planeIrradiance(600, 400, 150)).toEqual({ beamWm2: 400, diffuseWm2: 150, reflectedWm2: 50 });
    expect(planeIrradiance(500, 400, 150).reflectedWm2).toBe(0);
  });
});

describe("formula: cellTemp", () => {
  it("equals the ambient temperature in the dark", () => {
    expect(moduleTempC(10, 0, 2, 26.9, 6.2)).toBe(10);
  });

  it("is T_a + G ÷ (U0 + U1·v)", () => {
    expect(moduleTempC(20, 1000, 1, 26.9, 6.2)).toBeCloseTo(20 + 1000 / 33.1, 12);
  });

  it("cools with wind (monotonic)", () => {
    expect(moduleTempC(20, 800, 5, 26.9, 6.2)).toBeLessThan(moduleTempC(20, 800, 0, 26.9, 6.2));
  });
});

describe("formula: dcPower", () => {
  it("is exactly the nameplate power at STC", () => {
    expect(relativePower(1000, 25)).toBeCloseTo(1, 12);
    expect(dcPowerKw(100, 1000, 25)).toBeCloseTo(100, 12);
  });

  it("matches the Huld formula at 500 W/m² and 40 °C", () => {
    const l = Math.log(0.5);
    const t = 15;
    const expected = 0.5 * (1 - 0.017237 * l - 0.040465 * l * l + t * (-0.004702 + 0.000149 * l + 0.00017 * l * l) + 0.000005 * t * t);
    expect(relativePower(500, 40)).toBeCloseTo(expected, 12);
  });

  it("loses efficiency at low irradiance", () => {
    expect(relativePower(100, 25) / 0.1).toBeLessThan(1);
  });

  it("loses power when the module is hotter (monotonic)", () => {
    expect(relativePower(800, 55)).toBeLessThan(relativePower(800, 25));
  });

  it("is zero without irradiance and never negative", () => {
    expect(relativePower(0, 10)).toBe(0);
    expect(relativePower(0.001, 25)).toBeGreaterThanOrEqual(0);
  });
});

describe("formula: acPower", () => {
  it("applies the system losses", () => {
    expect(acPowerKw(100, 0.14)).toBeCloseTo(86, 12);
  });

  it("passes DC through without losses", () => {
    expect(acPowerKw(42, 0)).toBe(42);
  });

  it("chains reflection, temperature, Huld and losses for one array", () => {
    const hour = { irradiance: { beamWm2: 500, diffuseWm2: 150, reflectedWm2: 0 }, cosTheta: 0.9, tiltDeg: 10, ambientC: 15, windMs: 2 };
    const gEff = effectiveIrradiance(hour.irradiance, 0.9, 10, 0.16);
    const expected = 10 * relativePower(gEff, moduleTempC(15, gEff, 2, 26.9, 6.2)) * 0.86;
    expect(arrayOutputKw(10, hour, params)).toBeCloseTo(expected, 12);
  });

  it("increases with irradiance (monotonic)", () => {
    const at = (g: number) => arrayOutputKw(10, { irradiance: { beamWm2: g, diffuseWm2: 0, reflectedWm2: 0 }, cosTheta: 1, tiltDeg: 10, ambientC: 15, windMs: 1 }, params);
    expect(at(800)).toBeGreaterThan(at(400));
  });
});

describe("formula: specificYield", () => {
  it("is annual yield ÷ kWp", () => {
    expect(specificYield(95_000, 100)).toBe(950);
  });

  it("is zero without PV", () => {
    expect(specificYield(0, 0)).toBe(0);
  });
});
