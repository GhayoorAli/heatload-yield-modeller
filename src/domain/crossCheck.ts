import { monthOfHour } from "./simulate";

/** Pearson correlation of two equally long series; null when either is constant. */
export function correlation(x: readonly number[], y: readonly number[]): number | null {
  if (x.length !== y.length || x.length === 0) throw new RangeError("Series must be non-empty and equally long");
  const n = x.length;
  const mx = x.reduce((s, v) => s + v, 0) / n;
  const my = y.reduce((s, v) => s + v, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
}

/** Share of the annual total that falls in each month (12 values summing to 1). */
export function monthlyShares(hourly: readonly number[]): number[] {
  const months = Array.from({ length: 12 }, () => 0);
  hourly.forEach((v, h) => (months[monthOfHour(h)] += v));
  const total = months.reduce((s, v) => s + v, 0);
  return months.map((v) => (total > 0 ? v / total : 0));
}

export interface CrossCheck {
  /** Hourly correlation of the engine's heat with the GKO shape scaled to the same total. */
  hourlyCorrelation: number | null;
  /** Correlation of daily sums (removes the intraday shape the engine does not model). */
  dailyCorrelation: number | null;
  engineMonthly: number[];
  gkoMonthly: number[];
}

function dailySums(hourly: readonly number[]): number[] {
  const days: number[] = [];
  for (let d = 0; d < hourly.length / 24; d++) days.push(hourly.slice(d * 24, d * 24 + 24).reduce((s, v) => s + v, 0));
  return days;
}

/** Cross-check of the engine's hourly heat with the BDEW GKO heat profile (report only, no threshold). */
export function crossCheckWithGko(engineHeatKwh: readonly number[], gkoShape: readonly number[]): CrossCheck {
  const total = engineHeatKwh.reduce((s, v) => s + v, 0);
  const gko = gkoShape.map((v) => v * total);
  return {
    hourlyCorrelation: correlation(engineHeatKwh, gko),
    dailyCorrelation: correlation(dailySums(engineHeatKwh), dailySums(gko)),
    engineMonthly: monthlyShares(engineHeatKwh),
    gkoMonthly: monthlyShares(gko),
  };
}
