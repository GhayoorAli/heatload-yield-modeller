import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { simulate } from "@/domain/simulate";
import { defaultAssumptions } from "@/domain/assumptions";
import { seedProcessedData } from "@/server/seed";
import { createSeededContext, processedData } from "./helpers/testDb";

let ctx: Awaited<ReturnType<typeof createSeededContext>>;

beforeAll(async () => {
  ctx = await createSeededContext();
});

afterAll(async () => {
  await ctx.close();
});

describe("seed", () => {
  it("stores 8 cities, 40 buildings and 8,760 weather rows per city", async () => {
    expect(await ctx.repository.countRows()).toEqual({ cities: 8, buildings: 40, weatherHourly: 70_080, profileShapes: 87_600 });
  });

  it("is idempotent and keeps saved assumption overrides", async () => {
    await ctx.portfolio.saveAssumptions("3", { assumptions: { bivalencePointC: -2 } });
    await seedProcessedData(ctx.db, await processedData());
    expect(await ctx.repository.countRows()).toEqual({ cities: 8, buildings: 40, weatherHourly: 70_080, profileShapes: 87_600 });
    expect((await ctx.repository.getAssumptions(3)).building).toEqual({ bivalencePointC: -2 });
  });

  it("stores the DIN design temperatures with their source", async () => {
    const munich = (await ctx.repository.listCities()).find((c) => c.name === "München");
    expect(munich?.designTempC).toBe(-16);
    expect(munich?.designTempSource).toMatch(/DIN EN 12831/);
  });
});

describe("portfolio repository", () => {
  it("returns gap-free 8,760-hour climates in hour order", async () => {
    const [city] = await ctx.repository.listCities();
    const climate = (await ctx.repository.getClimates([city])).get(city.id);
    expect(climate?.tempC).toHaveLength(8760);
    expect(climate?.eastBeamWm2).toHaveLength(8760);
    expect(climate?.latDeg).toBe(city.lat);
  });

  it("returns profiles normalised to one", async () => {
    const g1 = await ctx.repository.getProfile("g1_elec");
    expect(g1).toHaveLength(8760);
    expect(g1.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 6);
  });

  it("re-validates stored buildings on read", async () => {
    const building = await ctx.repository.getBuilding(1);
    expect(building?.uValues.wall).toBeGreaterThan(0);
    expect(await ctx.repository.getBuilding(999)).toBeNull();
  });
});

describe("portfolio service", () => {
  it("simulates all 40 buildings", async () => {
    const rows = await ctx.portfolio.list();
    expect(rows).toHaveLength(40);
    expect(rows.every((r) => r.annual.heatDemandKwh > 0 && r.annual.pvKwh > 0)).toBe(true);
  });

  it("gives the same result as the pure engine on the CSV data", async () => {
    const data = await processedData();
    const building = data.buildings[0];
    const city = data.cities.find((c) => c.id === building.cityId);
    const detail = await ctx.portfolio.detail(String(building.id));
    expect(city?.design_temp_c).toBe(detail.climate.designTempC);
    const direct = simulate(building, detail.climate, detail.profiles, defaultAssumptions()).annual;
    const rows = await ctx.portfolio.list();
    const fromService = rows.find((r) => r.building.id === building.id)?.annual;
    expect(fromService?.heatDemandKwh).toBeCloseTo(direct.heatDemandKwh, 6);
  });

  it("applies saved overrides to the simulation", async () => {
    await ctx.portfolio.saveAssumptions("5", { assumptions: { pvUsableRoofShare: 0 } });
    const { result } = await ctx.portfolio.simulation("5");
    expect(result.annual.pvKwp).toBe(0);
  });

  it("rejects out-of-range and unknown assumptions with field paths", async () => {
    await expect(ctx.portfolio.saveAssumptions("1", { assumptions: { carnotEfficiency: 2 } })).rejects.toMatchObject({ issues: [{ path: "assumptions.carnotEfficiency" }] });
    await expect(ctx.portfolio.saveAssumptions("1", { assumptions: { nope: 1 } })).rejects.toMatchObject({ name: "ValidationError" });
  });

  it("treats unknown and malformed ids as not found", async () => {
    await expect(ctx.portfolio.detail("999")).rejects.toMatchObject({ name: "NotFoundError" });
    await expect(ctx.portfolio.detail("abc")).rejects.toMatchObject({ name: "NotFoundError" });
    await expect(ctx.portfolio.detail("-1")).rejects.toMatchObject({ name: "NotFoundError" });
  });
});

describe("own buildings", () => {
  const INPUT = { name: "Own Office Leipzig", cityId: 7, constructionBand: "1995_2001", bgfM2: 4000, floors: 4 };

  it("stores a new building with typical values and an id above the sample ids", async () => {
    const created = await ctx.portfolio.createBuilding(INPUT);
    expect(created.id).toBeGreaterThanOrEqual(1001);
    expect(created.custom).toBe(true);
    expect(created.uValues).toEqual({ wall: 0.5, roof: 0.3, window: 1.9, floor: 0.6 });
    expect(created.roofAreaM2).toBe(1000);
    const rows = await ctx.portfolio.list();
    expect(rows).toHaveLength(41);
    expect(rows.filter((r) => r.building.custom).map((r) => r.building.name)).toEqual(["Own Office Leipzig"]);
  });

  it("simulates it like a sample building and keeps its own assumptions", async () => {
    const id = String((await ctx.repository.listBuildings()).find((b) => b.custom)?.id);
    const { result } = await ctx.portfolio.simulation(id);
    expect(result.annual.designHeatLoadKw).toBeGreaterThan(0);
    expect(result.annual.jaz).toBeGreaterThan(2.5);
    expect(result.annual.pvKwp).toBeCloseTo(1000 * 0.6 * 0.12, 6);
    await ctx.portfolio.saveAssumptions(id, { assumptions: { bivalencePointC: 0 } });
    expect((await ctx.portfolio.simulation(id)).result.annual.hpRatedKw).toBeLessThan(result.annual.hpRatedKw);
  });

  it("survives a re-seed, which still restores the 40 sample buildings", async () => {
    await seedProcessedData(ctx.db, await processedData());
    const buildings = await ctx.repository.listBuildings();
    expect(buildings.filter((b) => !b.custom)).toHaveLength(40);
    expect(buildings.filter((b) => b.custom).map((b) => b.name)).toEqual(["Own Office Leipzig"]);
  });

  it("rejects a duplicate name, an unknown city and invalid values with field paths", async () => {
    await expect(ctx.portfolio.createBuilding({ ...INPUT, name: "own office leipzig" })).rejects.toMatchObject({ issues: [{ path: "name", message: "A building with this name already exists" }] });
    await expect(ctx.portfolio.createBuilding({ ...INPUT, name: "Office Köln 1" })).rejects.toMatchObject({ issues: [{ path: "name" }] });
    await expect(ctx.portfolio.createBuilding({ ...INPUT, name: "Elsewhere", cityId: 99 })).rejects.toMatchObject({ issues: [{ path: "cityId" }] });
    await expect(ctx.portfolio.createBuilding({ ...INPUT, name: "Tiny", bgfM2: 10 })).rejects.toMatchObject({ issues: [{ path: "bgfM2" }] });
  });

  it("gives finite results at the extremes of the allowed input ranges", async () => {
    const extremes = [
      { name: "Smallest", cityId: 3, constructionBand: "before_1978", bgfM2: 100, floors: 1, windowRatio: 0.95, uWall: 6, uRoof: 6, uWindow: 6, uFloor: 6, airChange: 3, designSupplyTempC: 90, electricityKwhA: 0, dhwKwhA: 0 },
      { name: "Largest", cityId: 2, constructionBand: "from_2016", bgfM2: 200_000, floors: 60, aspectRatio: 10, roofAreaM2: 0, windowRatio: 0.05, uWall: 0.05, uRoof: 0.05, uWindow: 0.05, uFloor: 0.05, airChange: 0, heatRecovery: 0.95, designSupplyTempC: 35, boilerEfficiency: 1.1 },
    ];
    for (const input of extremes) {
      const created = await ctx.portfolio.createBuilding(input);
      const { annual } = (await ctx.portfolio.simulation(String(created.id))).result;
      for (const value of [annual.designHeatLoadKw, annual.heatDemandKwh, annual.hpRatedKw, annual.coverage, annual.pvKwp, annual.co2BeforeT, annual.co2AfterT, annual.co2Reduction, annual.withBattery.selfConsumptionRatio, annual.withBattery.autarky]) {
        expect(Number.isFinite(value), `${input.name}: ${value}`).toBe(true);
      }
      expect(annual.coverage, input.name).toBeGreaterThanOrEqual(0);
      expect(annual.coverage, input.name).toBeLessThanOrEqual(1);
      await ctx.portfolio.deleteBuilding(String(created.id));
    }
  });

  it("deletes an own building with its assumptions, but never a sample building", async () => {
    const id = (await ctx.repository.listBuildings()).find((b) => b.custom)?.id ?? 0;
    await expect(ctx.portfolio.deleteBuilding("3")).rejects.toThrow("Sample buildings cannot be deleted");
    await expect(ctx.portfolio.deleteBuilding("999")).rejects.toThrow("Building not found");
    await ctx.portfolio.deleteBuilding(String(id));
    expect(await ctx.repository.getBuilding(id)).toBeNull();
    expect((await ctx.repository.getAssumptions(id)).building).toEqual({});
    expect(await ctx.portfolio.list()).toHaveLength(40);
  });

  it("never reuses the id of a deleted building", async () => {
    const first = await ctx.portfolio.createBuilding({ ...INPUT, name: "First" });
    await ctx.portfolio.deleteBuilding(String(first.id));
    const second = await ctx.portfolio.createBuilding({ ...INPUT, name: "Second" });
    expect(second.id).toBeGreaterThan(first.id);
    await ctx.portfolio.deleteBuilding(String(second.id));
  });
});

describe("validation service", () => {
  it("stores one run per reference with the model version", async () => {
    const results = await ctx.validation.run();
    expect(results).toHaveLength(3);
    const last = await ctx.validation.latestRun(results[0].reference.id);
    expect(last?.modelVersion).toMatch(/^\d+\.\d+\.\d+$/);
    expect(last?.engineValue).toBeCloseTo(results[0].outcome.engineValue, 9);
  });

  it("re-reads stored references with their full citation", async () => {
    const refs = await ctx.validation.references();
    expect(refs.map((r) => r.kind).sort()).toEqual(["heatLoad", "jaz", "pvYield"]);
    expect(refs.every((r) => r.source.url.startsWith("https://"))).toBe(true);
  });
});
