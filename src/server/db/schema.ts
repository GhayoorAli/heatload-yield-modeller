import { boolean, doublePrecision, index, integer, jsonb, pgSequence, pgTable, primaryKey, serial, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { UValues } from "@/domain/building";

export const cities = pgTable("cities", {
  id: integer("id").primaryKey(),
  name: text("name").notNull(),
  lat: doublePrecision("lat").notNull(),
  lon: doublePrecision("lon").notNull(),
  designTempC: doublePrecision("design_temp_c").notNull(),
  designTempSource: text("design_temp_source").notNull(),
});

export const weatherHourly = pgTable(
  "weather_hourly",
  {
    cityId: integer("city_id")
      .notNull()
      .references(() => cities.id, { onDelete: "cascade" }),
    hourOfYear: integer("hour_of_year").notNull(),
    tempC: doublePrecision("temp_c").notNull(),
    ghiWm2: doublePrecision("ghi_w_m2").notNull(),
    poaEastWm2: doublePrecision("poa_east_w_m2").notNull(),
    poaWestWm2: doublePrecision("poa_west_w_m2").notNull(),
    eastBeamWm2: doublePrecision("east_beam_w_m2").notNull(),
    eastDiffuseWm2: doublePrecision("east_diffuse_w_m2").notNull(),
    westBeamWm2: doublePrecision("west_beam_w_m2").notNull(),
    westDiffuseWm2: doublePrecision("west_diffuse_w_m2").notNull(),
    windMs: doublePrecision("wind_m_s").notNull(),
  },
  (table) => [primaryKey({ columns: [table.cityId, table.hourOfYear] })],
);

export const profileShapes = pgTable(
  "profile_shapes",
  {
    name: text("name").notNull(),
    hourOfYear: integer("hour_of_year").notNull(),
    value: doublePrecision("value").notNull(),
  },
  (table) => [primaryKey({ columns: [table.name, table.hourOfYear] })],
);

/** Ids of user-added buildings; sample buildings keep the ids of the CSV (1–40). */
export const CUSTOM_BUILDING_ID_START = 1001;
export const customBuildingIdSeq = pgSequence("custom_building_id_seq", { startWith: CUSTOM_BUILDING_ID_START });

export const buildings = pgTable(
  "buildings",
  {
    id: integer("id").primaryKey(),
    name: text("name").notNull(),
    cityId: integer("city_id")
      .notNull()
      .references(() => cities.id, { onDelete: "cascade" }),
    constructionBand: text("construction_band").notNull(),
    bgfM2: doublePrecision("bgf_m2").notNull(),
    floors: integer("floors").notNull(),
    aspectRatio: doublePrecision("aspect_ratio").notNull(),
    roofAreaM2: doublePrecision("roof_area_m2").notNull(),
    windowRatio: doublePrecision("window_ratio").notNull(),
    uValues: jsonb("u_values").$type<UValues>().notNull(),
    airChange: doublePrecision("air_change").notNull(),
    heatRecovery: doublePrecision("heat_recovery").notNull(),
    boilerEfficiency: doublePrecision("boiler_efficiency").notNull(),
    designSupplyTempC: doublePrecision("design_supply_temp_c").notNull(),
    electricityKwhA: doublePrecision("electricity_kwh_a").notNull(),
    dhwKwhA: doublePrecision("dhw_kwh_a").notNull(),
    /** true = added by the user; false = one of the seeded sample buildings. */
    custom: boolean("custom").notNull().default(false),
  },
  (table) => [index("buildings_city_idx").on(table.cityId)],
);

/** building_id null = portfolio default. Values are validated with assumptionOverridesSchema on write and read. */
export const assumptionSets = pgTable(
  "assumption_sets",
  {
    id: serial("id").primaryKey(),
    buildingId: integer("building_id").references(() => buildings.id, { onDelete: "cascade" }),
    values: jsonb("values").$type<Record<string, number>>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("assumption_sets_building_idx").on(table.buildingId)],
);

export const referenceCases = pgTable("reference_cases", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  kind: text("kind").notNull(),
  sourceUrl: text("source_url").notNull(),
  sourceCitation: text("source_citation").notNull(),
  inputs: jsonb("inputs").$type<Record<string, unknown>>().notNull(),
  referenceValue: doublePrecision("reference_value").notNull(),
  unit: text("unit").notNull(),
  tolerance: doublePrecision("tolerance").notNull(),
});

export const validationRuns = pgTable(
  "validation_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    referenceCaseId: text("reference_case_id")
      .notNull()
      .references(() => referenceCases.id, { onDelete: "cascade" }),
    engineValue: doublePrecision("engine_value").notNull(),
    deviation: doublePrecision("deviation").notNull(),
    ok: boolean("ok").notNull(),
    modelVersion: text("model_version").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("validation_runs_reference_created_idx").on(table.referenceCaseId, table.createdAt)],
);

export type CityRow = typeof cities.$inferSelect;
export type BuildingRow = typeof buildings.$inferSelect;
export type ReferenceCaseRow = typeof referenceCases.$inferSelect;
export type ValidationRunRow = typeof validationRuns.$inferSelect;
