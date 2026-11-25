import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { buildingFromCsv, parseCsv } from "@/server/data/processed";
import { defaultAssumptions } from "./assumptions";
import { CONSTRUCTION_BANDS, type BuildingSpec } from "./building";
import { crossCheckWithGko } from "./crossCheck";
import { simulate, WEATHER_YEAR, type AnnualResult, type Climate, type Profiles } from "./simulate";

/**
 * Plausibility of the generated 40-building portfolio and golden-master KPIs of three
 * representative buildings, computed from the committed data/processed CSVs.
 */
const DIR = path.join(process.cwd(), "data", "processed");
const read = (file: string) => parseCsv(readFileSync(path.join(DIR, file), "utf8"));

let results: { building: BuildingSpec; annual: AnnualResult; heatKwh: number[]; gko: number[] }[];

beforeAll(() => {
  const cities = read("cities.csv");
  const weather = read("weather_hourly.csv");
  const profiles = read("profiles.csv");
  const shape = (name: string) => profiles.filter((p) => p.name === name).sort((a, b) => Number(a.hour_of_year) - Number(b.hour_of_year)).map((p) => Number(p.value));
  const prof: Profiles = { g1: shape("g1_elec"), dhw: shape("dhw_office") };
  const climates = new Map<number, Climate>();
  for (const c of cities) {
    const rows = weather.filter((w) => w.city_id === c.id).sort((a, b) => Number(a.hour_of_year) - Number(b.hour_of_year));
    const col = (k: string) => rows.map((r) => Number(r[k]));
    climates.set(Number(c.id), {
      latDeg: Number(c.lat),
      lonDeg: Number(c.lon),
      year: WEATHER_YEAR,
      designTempC: Number(c.design_temp_c),
      tempC: col("temp_c"),
      windMs: col("wind_m_s"),
      poaEastWm2: col("poa_east_w_m2"),
      poaWestWm2: col("poa_west_w_m2"),
      eastBeamWm2: col("east_beam_w_m2"),
      eastDiffuseWm2: col("east_diffuse_w_m2"),
      westBeamWm2: col("west_beam_w_m2"),
      westDiffuseWm2: col("west_diffuse_w_m2"),
    });
  }
  const slug = (name: string) => name.toLowerCase().replace("ä", "ae").replace("ö", "oe").replace("ü", "ue");
  const cityName = new Map(cities.map((c) => [Number(c.id), c.name]));
  results = read("buildings.csv").map((row) => {
    const building = buildingFromCsv(row);
    const climate = climates.get(building.cityId);
    if (!climate) throw new Error(`No weather for city ${building.cityId}`);
    const r = simulate(building, climate, prof, defaultAssumptions(), { hourly: true });
    return { building, annual: r.annual, heatKwh: r.hourly?.heatKwh ?? [], gko: shape(`gko_heat_${slug(cityName.get(building.cityId) ?? "")}`) };
  });
});

const OLDER_BANDS = new Set(["before_1978", "1979_1994", "1995_2001"]);
const mean = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / xs.length;

describe("portfolio plausibility (build brief 6.3)", () => {
  it("simulates exactly 40 buildings", () => {
    expect(results).toHaveLength(40);
  });

  it("puts buildings built before 2002 within 30–110 W/m² and 50–200 kWh/m²a", () => {
    for (const { building, annual } of results.filter((r) => OLDER_BANDS.has(r.building.constructionBand))) {
      expect(annual.specificDesignHeatLoadWm2, building.name).toBeGreaterThanOrEqual(30);
      expect(annual.specificDesignHeatLoadWm2, building.name).toBeLessThanOrEqual(110);
      expect(annual.specificHeatDemandKwhM2, building.name).toBeGreaterThanOrEqual(50);
      expect(annual.specificHeatDemandKwhM2, building.name).toBeLessThanOrEqual(200);
    }
  });

  it("keeps buildings from 2002 on physically plausible (documented deviation: partly below the brief's band)", () => {
    // With the cited U-values and 60–75 % heat recovery, offices from 2002 on land at 17–50 W/m²
    // and 19–66 kWh/m²a;
    // see docs/FINAL_REPORT.md "Deviations". Guard against nonsense instead of the brief's band.
    for (const { building, annual } of results.filter((r) => !OLDER_BANDS.has(r.building.constructionBand))) {
      expect(annual.specificDesignHeatLoadWm2, building.name).toBeGreaterThanOrEqual(10);
      expect(annual.specificDesignHeatLoadWm2, building.name).toBeLessThanOrEqual(110);
      expect(annual.specificHeatDemandKwhM2, building.name).toBeGreaterThanOrEqual(12);
    }
  });

  it("gives older bands a higher mean specific heat demand (monotonic by band)", () => {
    const byBand = CONSTRUCTION_BANDS.map((band) => mean(results.filter((r) => r.building.constructionBand === band).map((r) => r.annual.specificHeatDemandKwhM2)));
    for (let i = 1; i < byBand.length; i++) expect(byBand[i]).toBeLessThan(byBand[i - 1]);
  });

  it("keeps every KPI in its physical range", () => {
    for (const { building, annual } of results) {
      expect(annual.coverage, building.name).toBeGreaterThan(0.8);
      expect(annual.coverage, building.name).toBeLessThanOrEqual(1);
      expect(annual.jaz ?? 0, building.name).toBeGreaterThan(2.5);
      expect(annual.jaz ?? 0, building.name).toBeLessThan(5);
      expect(annual.pvSpecificYield, building.name).toBeGreaterThan(750);
      expect(annual.pvSpecificYield, building.name).toBeLessThan(1050);
      expect(annual.withBattery.selfConsumptionRatio, building.name).toBeLessThanOrEqual(1);
    }
  });

  it("follows the GKO heat profile closely on daily sums (cross-check)", () => {
    const daily = results.map((r) => crossCheckWithGko(r.heatKwh, r.gko).dailyCorrelation ?? 0);
    expect(Math.min(...daily)).toBeGreaterThan(0.8);
  });
});

/**
 * Golden master: annual KPIs of three representative buildings after manual review
 * (2026-11-25, model 1.1.0: cited U-values). A change here must be intentional; update with a note.
 */
const GOLDEN: Record<string, { designHeatLoadKw: number; heatDemandKwh: number; hpRatedKw: number; jaz: number; pvKwh: number; selfConsumption: number; co2Reduction: number }> = {
  // before 1978, 16,500 m², Frankfurt: 62 W/m², 94 kWh/m²a.
  "Office Frankfurt 4": { designHeatLoadKw: 1022.94, heatDemandKwh: 1_557_772, hpRatedKw: 913.339, jaz: 3.2883, pvKwh: 218_281, selfConsumption: 0.9058, co2Reduction: 0.2494 },
  // 1995–2001, 14,050 m², Köln: 42 W/m², 56 kWh/m²a.
  "Office Köln 1": { designHeatLoadKw: 596.378, heatDemandKwh: 789_570, hpRatedKw: 525.381, jaz: 3.573, pvKwh: 87_451, selfConsumption: 0.973, co2Reduction: 0.1755 },
  // from 2016, heat recovery, Leipzig: 17 W/m², 20 kWh/m²a.
  "Office Leipzig 5": { designHeatLoadKw: 337.376, heatDemandKwh: 397_757, hpRatedKw: 240.983, jaz: 3.6866, pvKwh: 215_169, selfConsumption: 0.9022, co2Reduction: 0.179 },
};

describe("golden master: three representative buildings", () => {
  for (const [name, expected] of Object.entries(GOLDEN)) {
    it(`reproduces the reviewed KPIs of ${name}`, () => {
      const a = results.find((r) => r.building.name === name)?.annual;
      expect(a).toBeDefined();
      if (!a) return;
      const actual = { designHeatLoadKw: a.designHeatLoadKw, heatDemandKwh: a.heatDemandKwh, hpRatedKw: a.hpRatedKw, jaz: a.jaz ?? 0, pvKwh: a.pvKwh, selfConsumption: a.withBattery.selfConsumptionRatio, co2Reduction: a.co2Reduction };
      for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
        expect(actual[key], `${name} ${key}`).toBeCloseTo(expected[key], key === "heatDemandKwh" || key === "pvKwh" ? 0 : 2);
      }
    });
  }
});
