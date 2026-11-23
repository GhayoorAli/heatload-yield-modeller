import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { buildingSpecSchema, uValuesSchema, type BuildingSpec } from "@/domain/building";

/**
 * Reads data/processed/*.csv written by the Python pipeline. The files are simple
 * (no embedded newlines); the only quoted field is the u_values JSON column.
 */

export const PROCESSED_DIR = path.join(process.cwd(), "data", "processed");

export function parseCsv(text: string): Record<string, string>[] {
  const lines = text.trim().split(/\r?\n/);
  const header = splitLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = splitLine(line);
    if (cells.length !== header.length) throw new Error(`CSV row has ${cells.length} cells, expected ${header.length}: ${line}`);
    return Object.fromEntries(header.map((key, i) => [key, cells[i]]));
  });
}

function splitLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        current += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      cells.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells;
}

const num = z.coerce.number();

export const cityRowSchema = z.object({
  id: z.coerce.number().int(),
  name: z.string(),
  lat: num,
  lon: num,
  design_temp_c: num,
  design_temp_source: z.string(),
});
export type CityRow = z.infer<typeof cityRowSchema>;

export const weatherRowSchema = z.object({
  city_id: z.coerce.number().int(),
  hour_of_year: z.coerce.number().int().min(0).max(8759),
  temp_c: num,
  ghi_w_m2: num,
  poa_east_w_m2: num,
  poa_west_w_m2: num,
  east_beam_w_m2: num,
  east_diffuse_w_m2: num,
  west_beam_w_m2: num,
  west_diffuse_w_m2: num,
  wind_m_s: num,
});
export type WeatherRow = z.infer<typeof weatherRowSchema>;

export const profileRowSchema = z.object({ name: z.string(), hour_of_year: z.coerce.number().int(), value: num });
export type ProfileRow = z.infer<typeof profileRowSchema>;

export function buildingFromCsv(row: Record<string, string>): BuildingSpec {
  return buildingSpecSchema.parse({
    id: Number(row.id),
    name: row.name,
    cityId: Number(row.city_id),
    constructionBand: row.construction_band,
    bgfM2: Number(row.bgf_m2),
    floors: Number(row.floors),
    aspectRatio: Number(row.aspect_ratio),
    roofAreaM2: Number(row.roof_area_m2),
    windowRatio: Number(row.window_ratio),
    uValues: uValuesSchema.parse(JSON.parse(row.u_values)),
    airChange: Number(row.air_change),
    heatRecovery: Number(row.heat_recovery),
    boilerEfficiency: Number(row.boiler_efficiency),
    designSupplyTempC: Number(row.design_supply_temp_c),
    electricityKwhA: Number(row.electricity_kwh_a),
    dhwKwhA: Number(row.dhw_kwh_a),
  });
}

export interface ProcessedData {
  cities: CityRow[];
  weather: WeatherRow[];
  profiles: ProfileRow[];
  buildings: BuildingSpec[];
}

async function readRows(dir: string, file: string): Promise<Record<string, string>[]> {
  return parseCsv(await readFile(path.join(dir, file), "utf8"));
}

export async function loadProcessedData(dir: string = PROCESSED_DIR): Promise<ProcessedData> {
  const [cities, weather, profiles, buildings] = await Promise.all([
    readRows(dir, "cities.csv"),
    readRows(dir, "weather_hourly.csv"),
    readRows(dir, "profiles.csv"),
    readRows(dir, "buildings.csv"),
  ]);
  return {
    cities: cities.map((row) => cityRowSchema.parse(row)),
    weather: weather.map((row) => weatherRowSchema.parse(row)),
    profiles: profiles.map((row) => profileRowSchema.parse(row)),
    buildings: buildings.map(buildingFromCsv),
  };
}
