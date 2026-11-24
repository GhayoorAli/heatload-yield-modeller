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
