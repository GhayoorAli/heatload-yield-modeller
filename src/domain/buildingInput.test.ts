import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildingFromCsv, parseCsv } from "@/server/data/processed";
import { buildingSpecSchema, CONSTRUCTION_BANDS } from "./building";
import {
  BUILDING_FIELDS,
  BUILDING_FIELD_KEYS,
  buildingInputSchema,
  footprintM2,
  OPTIONAL_BUILDING_FIELDS,
  resolveBuildingInput,
  TYPICAL_SUPPLY_TEMP_C,
  TYPICAL_U_VALUES,
  typicalAirChange,
  typicalBuildingValues,
} from "./buildingInput";

const BASE = { name: "My office", cityId: 1, constructionBand: "1979_1994", bgfM2: 5000, floors: 4 } as const;
const issues = (input: unknown) => {
  const parsed = buildingInputSchema.safeParse(input);
  return parsed.success ? [] : parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
};

describe("building input schema", () => {
  it("accepts the five required fields alone", () => {
    expect(issues(BASE)).toEqual([]);
  });

  it("trims the name and rejects an empty one", () => {
    expect(buildingInputSchema.parse({ ...BASE, name: "  Tower  " }).name).toBe("Tower");
    expect(issues({ ...BASE, name: "   " })).toEqual(["name: Enter a name"]);
    expect(issues({ ...BASE, name: "x".repeat(81) })[0]).toMatch(/^name:/);
  });

  it("rejects unknown fields, unknown periods and missing required fields", () => {
    expect(issues({ ...BASE, colour: "red" })[0]).toMatch(/colour/);
    expect(issues({ ...BASE, constructionBand: "1850" })[0]).toMatch(/^constructionBand:/);
    const { bgfM2: _bgf, ...withoutBgf } = BASE;
    expect(issues(withoutBgf)[0]).toMatch(/^bgfM2:/);
  });

  it("enforces the range of every numeric field at both ends", () => {
    for (const key of BUILDING_FIELD_KEYS) {
      const { min, max } = BUILDING_FIELDS[key];
      // Roof area is also limited by the footprint, so test it on a building large enough.
      const base = key === "roofAreaM2" ? { ...BASE, bgfM2: 200_000, floors: 1 } : BASE;
      expect(issues({ ...base, [key]: min }), `${key} min`).toEqual([]);
      expect(issues({ ...base, [key]: max }), `${key} max`).toEqual([]);
      expect(issues({ ...base, [key]: max + 1 })[0], `${key} above`).toMatch(new RegExp(`^${key}:`));
      expect(issues({ ...base, [key]: min - 1 })[0], `${key} below`).toMatch(new RegExp(`^${key}:`));
    }
  });

  it("requires a whole number of floors", () => {
    expect(issues({ ...BASE, floors: 2.5 })[0]).toMatch(/^floors:/);
  });

  it("does not allow a roof larger than the footprint", () => {
    expect(issues({ ...BASE, roofAreaM2: 1250 })).toEqual([]);
    expect(issues({ ...BASE, roofAreaM2: 1251 })).toEqual(["roofAreaM2: Roof area cannot exceed the footprint of 1250 m² (BGF ÷ floors)"]);
  });
});

describe("typical values per construction period", () => {
  it("uses the same cited U-values as the 40 sample buildings", () => {
    const rows = parseCsv(readFileSync(path.join(process.cwd(), "data", "processed", "buildings.csv"), "utf8")).map(buildingFromCsv);
    expect(rows).toHaveLength(40);
    for (const building of rows) expect(building.uValues, building.name).toEqual(TYPICAL_U_VALUES[building.constructionBand]);
  });

  it("stays inside the ranges the sample buildings were drawn from", () => {
    const rows = parseCsv(readFileSync(path.join(process.cwd(), "data", "processed", "buildings.csv"), "utf8")).map(buildingFromCsv);
    const range = (pick: (b: (typeof rows)[number]) => number) => [Math.min(...rows.map(pick)), Math.max(...rows.map(pick))];
    for (const band of CONSTRUCTION_BANDS) {
      const t = typicalBuildingValues(band, 10_000, 5);
      const within = (value: number, [lo, hi]: number[], what: string) => {
        expect(value, `${band} ${what}`).toBeGreaterThanOrEqual(lo);
        expect(value, `${band} ${what}`).toBeLessThanOrEqual(hi);
      };
      within(t.aspectRatio, range((b) => b.aspectRatio), "aspect ratio");
      within(t.windowRatio, range((b) => b.windowRatio), "window ratio");
      within(t.airChange, range((b) => b.airChange), "air change");
      within(t.boilerEfficiency, range((b) => b.boilerEfficiency), "boiler efficiency");
      within(t.designSupplyTempC, range((b) => b.designSupplyTempC), "supply temperature");
      within(t.electricityKwhA / 10_000, range((b) => b.electricityKwhA / b.bgfM2), "electricity per m²");
      within(t.dhwKwhA / 10_000, range((b) => b.dhwKwhA / b.bgfM2), "hot water per m²");
    }
  });

  it("gives older buildings hotter radiators, leakier envelopes and no heat recovery", () => {
    expect(TYPICAL_SUPPLY_TEMP_C.before_1978).toBe(70);
    expect(TYPICAL_SUPPLY_TEMP_C.from_2016).toBe(55);
    expect(CONSTRUCTION_BANDS.map(typicalAirChange)).toEqual([1, 0.9, 0.8, 0.7, 0.6]);
    expect(typicalBuildingValues("before_1978", 5000, 4).heatRecovery).toBe(0);
    expect(typicalBuildingValues("from_2016", 5000, 4).heatRecovery).toBe(0.68);
  });

  it("scales roof and demand with size", () => {
    const t = typicalBuildingValues("1995_2001", 6000, 4);
    expect(t.roofAreaM2).toBe(1500);
    expect(footprintM2(1000, 3)).toBe(333.3);
    expect(t.electricityKwhA).toBe(540_000);
    expect(t.dhwKwhA).toBe(21_000);
  });

  it("covers every optional field", () => {
    expect(Object.keys(typicalBuildingValues("1979_1994", 5000, 4)).sort()).toEqual([...OPTIONAL_BUILDING_FIELDS].sort());
  });
});

describe("resolveBuildingInput", () => {
  it("fills every optional field with the typical value", () => {
    const resolved = resolveBuildingInput(buildingInputSchema.parse(BASE));
    expect(resolved).toEqual({
      name: "My office",
      cityId: 1,
      constructionBand: "1979_1994",
      bgfM2: 5000,
      floors: 4,
      aspectRatio: 2,
      roofAreaM2: 1250,
      windowRatio: 0.4,
      uValues: { wall: 0.6, roof: 0.4, window: 3.2, floor: 0.6 },
      airChange: 0.9,
      heatRecovery: 0,
      boilerEfficiency: 0.92,
      designSupplyTempC: 66,
      electricityKwhA: 450_000,
      dhwKwhA: 17_500,
    });
  });

  it("keeps the values the user entered, including zero", () => {
    const resolved = resolveBuildingInput(buildingInputSchema.parse({ ...BASE, uWindow: 1.1, roofAreaM2: 0, heatRecovery: 0.8, dhwKwhA: 0 }));
    expect(resolved.uValues).toEqual({ wall: 0.6, roof: 0.4, window: 1.1, floor: 0.6 });
    expect(resolved.roofAreaM2).toBe(0);
    expect(resolved.heatRecovery).toBe(0.8);
    expect(resolved.dhwKwhA).toBe(0);
  });

  it("always yields a building the engine accepts", () => {
    for (const band of CONSTRUCTION_BANDS) {
      const resolved = resolveBuildingInput(buildingInputSchema.parse({ ...BASE, constructionBand: band }));
      expect(buildingSpecSchema.safeParse({ id: 1001, ...resolved }).success, band).toBe(true);
    }
  });
});
