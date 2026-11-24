import { beforeAll, describe, expect, it } from "vitest";
import { loadReferenceCases, loadReferenceSeries } from "@/server/data/references";
import { runValidation, type ValidationResult } from "@/server/validationService";
import { DEFAULT_TOLERANCE } from "./validation";

/**
 * One test per published reference building (build brief section 8). Each fails when the
 * engine deviates by more than 6 % from the published value, computed from the documented
 * inputs in data/references/*.json only.
 */
let results: ValidationResult[];

beforeAll(async () => {
  results = await runValidation(await loadReferenceCases(), (file) => loadReferenceSeries(file));
});

const byId = (id: string) => {
  const r = results.find((x) => x.reference.id === id);
  if (!r) throw new Error(`Reference ${id} missing`);
  return r;
};

describe("validation against published reference buildings (≤ 6 %)", () => {
  it("uses the 6 % tolerance for every reference", () => {
    expect(results).toHaveLength(3);
    for (const r of results) expect(r.reference.tolerance).toBe(DEFAULT_TOLERANCE);
  });

  it("RB1 design heat load is within 6 % of the published DIN EN 12831 example", () => {
    expect(Math.abs(byId("rb1-heat-load").outcome.deviation)).toBeLessThanOrEqual(DEFAULT_TOLERANCE);
  });

  it("RB2 Jahresarbeitszahl is within 6 % of the Fraunhofer ISE field measurement", () => {
    expect(Math.abs(byId("rb2-jaz").outcome.deviation)).toBeLessThanOrEqual(DEFAULT_TOLERANCE);
  });

  it("RB3 PV specific yield is within 6 % of the measured regional yield", () => {
    expect(Math.abs(byId("rb3-pv-yield").outcome.deviation)).toBeLessThanOrEqual(DEFAULT_TOLERANCE);
  });
});
