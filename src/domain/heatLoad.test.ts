import { describe, expect, it } from "vitest";
import { geometry } from "./building";
import { SAMPLE_BUILDING } from "./testFixtures";
import {
  buildingEnvelope,
  designHeatLoadKw,
  dhwKw,
  effectiveAirChange,
  heatingLimitC,
  heatLossCoefficients,
  isOfficeHour,
  setbackMultiplier,
  spaceHeatKw,
  transmissionCoefficient,
  ventilationCoefficient,
} from "./heatLoad";


describe("formula: geometry", () => {
  const g = geometry(SAMPLE_BUILDING);

  it("derives footprint, length and width from BGF, floors and aspect ratio", () => {
    expect(g.footprintM2).toBe(1000);
    expect(g.widthM).toBeCloseTo(20, 10);
    expect(g.lengthM).toBeCloseTo(50, 10);
  });

  it("computes the facade as perimeter × floors × 3.5 m", () => {
    expect(g.facadeM2).toBeCloseTo(140 * 4 * 3.5, 9);
  });

  it("splits the facade into windows and wall by window ratio", () => {
    expect(g.windowM2).toBeCloseTo(784, 9);
    expect(g.wallM2).toBeCloseTo(1176, 9);
    expect(g.windowM2 + g.wallM2).toBeCloseTo(g.facadeM2, 9);
  });

  it("uses the footprint for roof and ground floor and BGF × 3.0 m for the volume", () => {
    expect(g.roofM2).toBe(1000);
    expect(g.floorM2).toBe(1000);
    expect(g.heatedVolumeM3).toBe(12_000);
    expect(g.envelopeM2).toBeCloseTo(1960 + 2000, 9);
  });

  it("gives a square plan for aspect ratio 1", () => {
    const square = geometry({ ...SAMPLE_BUILDING, aspectRatio: 1 });
    expect(square.lengthM).toBeCloseTo(square.widthM, 12);
  });
});

describe("formula: transmission", () => {
  it("sums U·A·f over elements and adds the thermal-bridge surcharge on the whole envelope", () => {
    const elements = [
      { name: "Wall", uWm2K: 0.5, areaM2: 100, factor: 1 },
      { name: "Floor", uWm2K: 1.0, areaM2: 50, factor: 0.5 },
    ];
    // 50 + 25 + 0.05 × 150 = 82.5
    expect(transmissionCoefficient(elements, 0.05)).toBeCloseTo(82.5, 12);
  });

  it("is zero for an empty envelope", () => {
    expect(transmissionCoefficient([], 0.05)).toBe(0);
  });

  it("applies f_ground only to the ground floor of a sample building", () => {
    const envelope = buildingEnvelope(SAMPLE_BUILDING, 0.5);
    expect(envelope.map((e) => e.factor)).toEqual([1, 1, 1, 0.5]);
  });

  it("matches a hand calculation for the sample building", () => {
    // wall 1176·1.2 + window 784·2.8 + roof 1000·0.8 + floor 1000·1.0·0.5 + 0.05·3960
    const expected = 1411.2 + 2195.2 + 800 + 500 + 198;
    expect(transmissionCoefficient(buildingEnvelope(SAMPLE_BUILDING, 0.5), 0.05)).toBeCloseTo(expected, 9);
  });

  it("grows when U-values grow (monotonic)", () => {
    const base = transmissionCoefficient(buildingEnvelope(SAMPLE_BUILDING, 0.5), 0.05);
    const worse = transmissionCoefficient(buildingEnvelope({ ...SAMPLE_BUILDING, uValues: { ...SAMPLE_BUILDING.uValues, wall: 1.5 } }, 0.5), 0.05);
    expect(worse).toBeGreaterThan(base);
  });
});

describe("formula: effectiveAirChange", () => {
  it("returns n without heat recovery", () => {
    expect(effectiveAirChange(0.8, 0)).toBe(0.8);
  });

  it("reduces n by the recovery efficiency", () => {
    expect(effectiveAirChange(1.0, 0.75)).toBeCloseTo(0.25, 12);
  });
});

describe("formula: ventilation", () => {
  it("is 0.34 · n_eff · V", () => {
    expect(ventilationCoefficient(0.5, 1000)).toBeCloseTo(170, 12);
  });

  it("is zero without air change", () => {
    expect(ventilationCoefficient(0, 5000)).toBe(0);
  });
});

describe("formula: designHeatLoad", () => {
  it("is (H_T + H_V) · ΔT / 1000", () => {
    expect(designHeatLoadKw(1000, 20, -12)).toBeCloseTo(32, 12);
  });

  it("is zero when the design temperature equals the indoor temperature", () => {
    expect(designHeatLoadKw(1000, 20, 20)).toBe(0);
  });

  it("grows when the design temperature is colder (monotonic)", () => {
    expect(designHeatLoadKw(1000, 20, -16)).toBeGreaterThan(designHeatLoadKw(1000, 20, -10));
  });

  it("adds transmission and ventilation for a building", () => {
    const h = heatLossCoefficients(SAMPLE_BUILDING, { thermalBridgeU: 0.05, groundFactor: 0.5 });
    expect(h.ventilationWK).toBeCloseTo(0.34 * 0.8 * 12_000, 9);
    expect(h.totalWK).toBeCloseTo(h.transmissionWK + h.ventilationWK, 9);
  });
});

describe("formula: heatingLimit", () => {
  it("is the old limit for the oldest band and the new limit for the newest", () => {
    expect(heatingLimitC("before_1978", 15, 12)).toBe(15);
    expect(heatingLimitC("from_2016", 15, 12)).toBe(12);
  });

  it("interpolates linearly in between", () => {
    expect(heatingLimitC("1995_2001", 15, 12)).toBeCloseTo(13.5, 12);
  });
});

describe("formula: spaceHeat", () => {
  it("is zero at and above the heating limit", () => {
    expect(spaceHeatKw(1000, 15, 15)).toBe(0);
    expect(spaceHeatKw(1000, 15, 25)).toBe(0);
  });

  it("is H · (θ_limit − θ_e) / 1000 below it", () => {
    expect(spaceHeatKw(2000, 15, 5)).toBeCloseTo(20, 12);
  });

  it("increases as it gets colder (monotonic)", () => {
    expect(spaceHeatKw(1000, 15, -10)).toBeGreaterThan(spaceHeatKw(1000, 15, 0));
  });

  it("recognises office hours in UTC (CET = UTC+1)", () => {
    // 2019-01-01 (Tuesday) 08:00 local = hour 7 UTC.
    expect(isOfficeHour(7)).toBe(true);
    // 06:00 UTC = 07:00 local, first office hour.
    expect(isOfficeHour(6)).toBe(true);
    expect(isOfficeHour(5)).toBe(false);
    // 2019-01-05 is a Saturday: 12:00 local = 4·24 + 11 UTC.
    expect(isOfficeHour(4 * 24 + 11)).toBe(false);
  });

  it("reduces space heat outside office hours by the setback share", () => {
    expect(setbackMultiplier(2, 0.3)).toBeCloseTo(0.7, 12);
    expect(setbackMultiplier(10, 0.3)).toBe(1);
  });
});

describe("formula: dhw", () => {
  it("scales the annual DHW demand by the hourly shape", () => {
    expect(dhwKw(10_000, 0.001)).toBeCloseTo(10, 12);
  });

  it("is zero when the shape is zero", () => {
    expect(dhwKw(10_000, 0)).toBe(0);
  });
});
