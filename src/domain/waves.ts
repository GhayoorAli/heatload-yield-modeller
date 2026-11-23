export const WAVES = ["welle1", "welle2", "pruefen"] as const;
export type Wave = (typeof WAVES)[number];

export const WAVE_LABELS: Record<Wave, string> = { welle1: "Welle 1", welle2: "Welle 2", pruefen: "Prüfen" };

export interface WaveRules {
  wave1MinCoverage: number;
  wave1MinJaz: number;
  wave1MinCo2Reduction: number;
  wave2MinJaz: number;
}

export interface WaveInput {
  coverage: number;
  jaz: number | null;
  co2Reduction: number;
}

/**
 * Welle 1: coverage ≥ 85 %, JAZ ≥ 2.8 and CO₂ reduction ≥ 50 %.
 * Welle 2: JAZ ≥ 2.5.
 * Prüfen: everything else (needs engineering review, e.g. supply temperature too high).
 */
export function assignWave(input: WaveInput, rules: WaveRules): Wave {
  const jaz = input.jaz ?? 0;
  if (input.coverage >= rules.wave1MinCoverage && jaz >= rules.wave1MinJaz && input.co2Reduction >= rules.wave1MinCo2Reduction) return "welle1";
  if (jaz >= rules.wave2MinJaz) return "welle2";
  return "pruefen";
}

/** Short reason for the wave, shown next to the badge. */
export function waveReason(input: WaveInput, rules: WaveRules): string {
  const wave = assignWave(input, rules);
  if (wave === "welle1") return "Meets all Welle 1 criteria";
  const misses: string[] = [];
  if (input.coverage < rules.wave1MinCoverage) misses.push("coverage");
  if ((input.jaz ?? 0) < rules.wave1MinJaz) misses.push("JAZ");
  if (input.co2Reduction < rules.wave1MinCo2Reduction) misses.push("CO₂ reduction");
  return wave === "welle2" ? `Below Welle 1 on ${misses.join(", ")}` : "JAZ below Welle 2 threshold: review supply temperatures";
}
