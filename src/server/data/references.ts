import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { referenceBaseSchema, type ReferenceCase } from "@/domain/validation";
import { parseCsv } from "./processed";

export const REFERENCES_DIR = path.join(process.cwd(), "data", "references");

/** data/references/*.json, validated, sorted by id. */
export async function loadReferenceCases(dir: string = REFERENCES_DIR): Promise<ReferenceCase[]> {
  const files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  return Promise.all(files.map(async (f) => referenceBaseSchema.parse(JSON.parse(await readFile(path.join(dir, f), "utf8")))));
}

export type ReferenceSeries = Record<string, number[]>;

/** Columns of a reference weather CSV, e.g. { temp_c: [...], poa_w_m2: [...] }. */
export async function loadReferenceSeries(file: string, dir: string = REFERENCES_DIR): Promise<ReferenceSeries> {
  if (path.basename(file) !== file) throw new Error(`Reference weather file must be a plain file name: ${file}`);
  const rows = parseCsv(await readFile(path.join(dir, file), "utf8"));
  const series: ReferenceSeries = {};
  for (const key of Object.keys(rows[0] ?? {})) series[key] = rows.map((r) => Number(r[key]));
  return series;
}
