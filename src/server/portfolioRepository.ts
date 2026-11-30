import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { buildingSpecSchema, type BuildingSpec } from "@/domain/building";
import type { NewBuilding } from "@/domain/buildingInput";
import { WEATHER_YEAR, type Climate } from "@/domain/simulate";
import { assumptionSets, buildings, cities, customBuildingIdSeq, profileShapes, weatherHourly, type BuildingRow, type CityRow } from "./db/schema";
import type { Database } from "./db/types";

export interface City {
  id: number;
  name: string;
  lat: number;
  lon: number;
  designTempC: number;
  designTempSource: string;
}

function toCity(row: CityRow): City {
  return { id: row.id, name: row.name, lat: row.lat, lon: row.lon, designTempC: row.designTempC, designTempSource: row.designTempSource };
}

/** A building as stored: the engine's spec plus whether the user added it. */
export type StoredBuilding = BuildingSpec & { custom: boolean };

/** Stored rows are re-validated on read so a schema change never feeds the engine bad data silently. */
function toBuilding(row: BuildingRow): StoredBuilding {
  const spec = buildingSpecSchema.parse({
    id: row.id,
    name: row.name,
    cityId: row.cityId,
    constructionBand: row.constructionBand,
    bgfM2: row.bgfM2,
    floors: row.floors,
    aspectRatio: row.aspectRatio,
    roofAreaM2: row.roofAreaM2,
    windowRatio: row.windowRatio,
    uValues: row.uValues,
    airChange: row.airChange,
    heatRecovery: row.heatRecovery,
    boilerEfficiency: row.boilerEfficiency,
    designSupplyTempC: row.designSupplyTempC,
    electricityKwhA: row.electricityKwhA,
    dhwKwhA: row.dhwKwhA,
  });
  return { ...spec, custom: row.custom };
}

type SeriesKey = "tempC" | "windMs" | "poaEastWm2" | "poaWestWm2" | "eastBeamWm2" | "eastDiffuseWm2" | "westBeamWm2" | "westDiffuseWm2";
type MutableSeries = Record<SeriesKey, number[]>;

function emptySeries(): MutableSeries {
  return { tempC: [], windMs: [], poaEastWm2: [], poaWestWm2: [], eastBeamWm2: [], eastDiffuseWm2: [], westBeamWm2: [], westDiffuseWm2: [] };
}

export interface StoredAssumptions {
  portfolio: Record<string, number>;
  building: Record<string, number>;
  updatedAt: string | null;
}

export function createPortfolioRepository(db: Database) {
  return {
    async listCities(): Promise<City[]> {
      return (await db.select().from(cities).orderBy(asc(cities.id))).map(toCity);
    },

    async getCity(id: number): Promise<City | null> {
      const [row] = await db.select().from(cities).where(eq(cities.id, id));
      return row ? toCity(row) : null;
    },

    async listBuildings(): Promise<StoredBuilding[]> {
      return (await db.select().from(buildings).orderBy(asc(buildings.id))).map(toBuilding);
    },

    async getBuilding(id: number): Promise<StoredBuilding | null> {
      const [row] = await db.select().from(buildings).where(eq(buildings.id, id));
      return row ? toBuilding(row) : null;
    },

    /** Stores a user-added building; its id comes from a sequence that starts above the sample ids. */
    async createBuilding(values: NewBuilding): Promise<StoredBuilding> {
      const [row] = await db
        .insert(buildings)
        .values({ ...values, id: sql`nextval('${sql.raw(customBuildingIdSeq.seqName ?? "custom_building_id_seq")}')`, custom: true })
        .returning();
      return toBuilding(row);
    },

    /** Deletes a user-added building with its assumptions; sample buildings are never deleted here. */
    async deleteCustomBuilding(id: number): Promise<boolean> {
      const deleted = await db.delete(buildings).where(and(eq(buildings.id, id), eq(buildings.custom, true))).returning({ id: buildings.id });
      return deleted.length > 0;
    },

    async countCustomBuildings(): Promise<number> {
      return db.$count(buildings, eq(buildings.custom, true));
    },

    /** Weather of one or more cities, each as gap-free 8,760-hour arrays. */
    async getClimates(cityRows: City[]): Promise<Map<number, Climate>> {
      const ids = cityRows.map((c) => c.id);
      const rows = ids.length
        ? await db.select().from(weatherHourly).where(inArray(weatherHourly.cityId, ids)).orderBy(asc(weatherHourly.cityId), asc(weatherHourly.hourOfYear))
        : [];
      const series = new Map<number, MutableSeries>();
      for (const city of cityRows) series.set(city.id, emptySeries());
      for (const row of rows) {
        const s = series.get(row.cityId);
        if (!s) continue;
        s.tempC.push(row.tempC);
        s.windMs.push(row.windMs);
        s.poaEastWm2.push(row.poaEastWm2);
        s.poaWestWm2.push(row.poaWestWm2);
        s.eastBeamWm2.push(row.eastBeamWm2);
        s.eastDiffuseWm2.push(row.eastDiffuseWm2);
        s.westBeamWm2.push(row.westBeamWm2);
        s.westDiffuseWm2.push(row.westDiffuseWm2);
      }
      return new Map(cityRows.map((city) => [city.id, { latDeg: city.lat, lonDeg: city.lon, year: WEATHER_YEAR, designTempC: city.designTempC, ...(series.get(city.id) ?? emptySeries()) }]));
    },

    async getProfile(name: string): Promise<number[]> {
      const rows = await db.select({ value: profileShapes.value }).from(profileShapes).where(eq(profileShapes.name, name)).orderBy(asc(profileShapes.hourOfYear));
      return rows.map((r) => r.value);
    },

    async getAssumptions(buildingId: number): Promise<StoredAssumptions> {
      const [portfolio] = await db.select().from(assumptionSets).where(isNull(assumptionSets.buildingId));
      const [building] = await db.select().from(assumptionSets).where(eq(assumptionSets.buildingId, buildingId));
      return { portfolio: portfolio?.values ?? {}, building: building?.values ?? {}, updatedAt: building?.updatedAt.toISOString() ?? null };
    },

    async listBuildingAssumptions(): Promise<{ portfolio: Record<string, number>; byBuilding: Map<number, Record<string, number>> }> {
      const rows = await db.select().from(assumptionSets);
      const byBuilding = new Map<number, Record<string, number>>();
      let portfolio: Record<string, number> = {};
      for (const row of rows) {
        if (row.buildingId === null) portfolio = row.values;
        else byBuilding.set(row.buildingId, row.values);
      }
      return { portfolio, byBuilding };
    },

    async saveBuildingAssumptions(buildingId: number, values: Record<string, number>): Promise<string> {
      const now = new Date();
      await db
        .insert(assumptionSets)
        .values({ buildingId, values, updatedAt: now })
        .onConflictDoUpdate({ target: assumptionSets.buildingId, set: { values, updatedAt: now } });
      return now.toISOString();
    },

    /** Replaces the portfolio-wide overrides (the row with building_id NULL). */
    async savePortfolioAssumptions(values: Record<string, number>): Promise<string> {
      const now = new Date();
      // NULLs never conflict in a unique index, so replace instead of upserting.
      await db.transaction(async (tx) => {
        await tx.delete(assumptionSets).where(isNull(assumptionSets.buildingId));
        await tx.insert(assumptionSets).values({ buildingId: null, values, updatedAt: now });
      });
      return now.toISOString();
    },

    async countRows(): Promise<{ cities: number; buildings: number; weatherHourly: number; profileShapes: number }> {
      const count = async (table: typeof cities | typeof buildings | typeof weatherHourly | typeof profileShapes) => (await db.$count(table));
      return { cities: await count(cities), buildings: await count(buildings), weatherHourly: await count(weatherHourly), profileShapes: await count(profileShapes) };
    },
  };
}

export type PortfolioRepository = ReturnType<typeof createPortfolioRepository>;
