import { and, eq, notInArray } from "drizzle-orm";
import type { ProcessedData } from "./data/processed";
import { buildings, cities, profileShapes, weatherHourly } from "./db/schema";
import type { Database } from "./db/types";

const BATCH = 2_000;

async function insertBatches<T>(rows: T[], insert: (batch: T[]) => Promise<unknown>): Promise<void> {
  for (let i = 0; i < rows.length; i += BATCH) await insert(rows.slice(i, i + BATCH));
}

export interface SeedSummary {
  cities: number;
  buildings: number;
  weatherHourly: number;
  profileShapes: number;
}

/**
 * Loads data/processed into the database. Idempotent: cities and buildings are
 * upserted (so saved assumption overrides survive), hourly series are replaced.
 * Buildings the user added (custom = true) are left alone.
 */
export async function seedProcessedData(db: Database, data: ProcessedData): Promise<SeedSummary> {
  await db.transaction(async (tx) => {
    for (const c of data.cities) {
      const row = { id: c.id, name: c.name, lat: c.lat, lon: c.lon, designTempC: c.design_temp_c, designTempSource: c.design_temp_source };
      await tx.insert(cities).values(row).onConflictDoUpdate({ target: cities.id, set: row });
    }
    for (const b of data.buildings) {
      const { id, ...rest } = b;
      await tx.insert(buildings).values({ id, ...rest, custom: false }).onConflictDoUpdate({ target: buildings.id, set: { ...rest, custom: false } });
    }
    await tx.delete(weatherHourly);
    await insertBatches(data.weather, (batch) =>
      tx.insert(weatherHourly).values(
        batch.map((w) => ({ cityId: w.city_id, hourOfYear: w.hour_of_year, tempC: w.temp_c, ghiWm2: w.ghi_w_m2, poaEastWm2: w.poa_east_w_m2, poaWestWm2: w.poa_west_w_m2, eastBeamWm2: w.east_beam_w_m2, eastDiffuseWm2: w.east_diffuse_w_m2, westBeamWm2: w.west_beam_w_m2, westDiffuseWm2: w.west_diffuse_w_m2, windMs: w.wind_m_s })),
      ),
    );
    await tx.delete(profileShapes);
    await insertBatches(data.profiles, (batch) => tx.insert(profileShapes).values(batch.map((p) => ({ name: p.name, hourOfYear: p.hour_of_year, value: p.value }))));
    // Sample buildings removed from the CSV disappear from the database too.
    const ids = data.buildings.map((b) => b.id);
    await tx.delete(buildings).where(and(eq(buildings.custom, false), notInArray(buildings.id, ids)));
  });
  return { cities: data.cities.length, buildings: data.buildings.length, weatherHourly: data.weather.length, profileShapes: data.profiles.length };
}
