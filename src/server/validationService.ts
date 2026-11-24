import { desc, eq } from "drizzle-orm";
import {
  compareWithReference,
  evaluateHeatLoad,
  evaluateJaz,
  evaluatePvYield,
  heatLoadInputsSchema,
  jazInputsSchema,
  pvYieldInputsSchema,
  referenceBaseSchema,
  type ReferenceCase,
  type ValidationOutcome,
} from "@/domain/validation";
import { MODEL_VERSION } from "@/domain/version";
import type { ReferenceSeries } from "./data/references";
import { referenceCases, validationRuns, type ReferenceCaseRow } from "./db/schema";
import type { Database } from "./db/types";

export type SeriesLoader = (file: string) => Promise<ReferenceSeries>;

export interface ReferenceEvaluation {
  engineValue: number;
  details: Record<string, number>;
}

/** Engine value of one reference from its documented inputs. */
export async function evaluateReference(ref: ReferenceCase, loadSeries: SeriesLoader): Promise<ReferenceEvaluation> {
  switch (ref.kind) {
    case "heatLoad":
      return { engineValue: evaluateHeatLoad(heatLoadInputsSchema.parse(ref.inputs)), details: {} };
    case "jaz": {
      const inputs = jazInputsSchema.parse(ref.inputs);
      const series = await loadSeries(inputs.weatherFile);
      const { jaz, carnotEfficiency } = evaluateJaz(inputs, series.temp_c);
      return { engineValue: jaz, details: { carnotEfficiency } };
    }
    case "pvYield": {
      const inputs = pvYieldInputsSchema.parse(ref.inputs);
      const series = await loadSeries(inputs.weatherFile);
      return {
        engineValue: evaluatePvYield(inputs, { poaWm2: series.poa_w_m2, beamWm2: series.beam_w_m2, diffuseWm2: series.diffuse_w_m2, tempC: series.temp_c, windMs: series.wind_m_s }),
        details: {},
      };
    }
  }
}

export interface ValidationResult {
  reference: ReferenceCase;
  outcome: ValidationOutcome;
  details: Record<string, number>;
}

export async function runValidation(references: ReferenceCase[], loadSeries: SeriesLoader): Promise<ValidationResult[]> {
  return Promise.all(
    references.map(async (reference) => {
      const { engineValue, details } = await evaluateReference(reference, loadSeries);
      return { reference, outcome: compareWithReference(engineValue, reference.referenceValue, reference.tolerance), details };
    }),
  );
}

/** Upserts the reference cases (the full case incl. source is kept in inputs for display). */
export async function seedReferenceCases(db: Database, references: ReferenceCase[]): Promise<number> {
  for (const r of references) {
    const row = { id: r.id, name: r.name, kind: r.kind, sourceUrl: r.source.url, sourceCitation: r.citation, inputs: r as unknown as Record<string, unknown>, referenceValue: r.referenceValue, unit: r.unit, tolerance: r.tolerance };
    await db.insert(referenceCases).values(row).onConflictDoUpdate({ target: referenceCases.id, set: row });
  }
  return references.length;
}

function toReference(row: ReferenceCaseRow): ReferenceCase {
  // Re-validated on read; the stored inputs column holds the whole documented case.
  return referenceBaseSchema.parse(row.inputs);
}

export interface StoredRun {
  engineValue: number;
  deviation: number;
  ok: boolean;
  modelVersion: string;
  createdAt: string;
}

export function createValidationService(deps: { db: Database; loadSeries: SeriesLoader }) {
  const { db } = deps;
  return {
    async references(): Promise<ReferenceCase[]> {
      return (await db.select().from(referenceCases).orderBy(referenceCases.id)).map(toReference);
    },

    /** Evaluates all references without storing anything. */
    async evaluate(): Promise<ValidationResult[]> {
      return runValidation(await this.references(), deps.loadSeries);
    },

    /** Evaluates all references and stores one validation_runs row each. */
    async run(): Promise<ValidationResult[]> {
      const results = await this.evaluate();
      for (const r of results) {
        await db.insert(validationRuns).values({ referenceCaseId: r.reference.id, engineValue: r.outcome.engineValue, deviation: r.outcome.deviation, ok: r.outcome.ok, modelVersion: MODEL_VERSION });
      }
      return results;
    },

    async latestRun(referenceId: string): Promise<StoredRun | null> {
      const [row] = await db.select().from(validationRuns).where(eq(validationRuns.referenceCaseId, referenceId)).orderBy(desc(validationRuns.createdAt)).limit(1);
      return row ? { engineValue: row.engineValue, deviation: row.deviation, ok: row.ok, modelVersion: row.modelVersion, createdAt: row.createdAt.toISOString() } : null;
    },
  };
}

export type ValidationService = ReturnType<typeof createValidationService>;
