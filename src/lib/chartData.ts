import type { Assumptions } from "@/domain/assumptions";
import type { BuildingSpec } from "@/domain/building";
import { availableCapacityKw, cop, heatingCurveC } from "@/domain/heatPump";
import { MONTH_LABELS, type HourlySeries, type MonthlyResult } from "@/domain/simulate";

export interface DurationPoint {
  hours: number;
  heatKw: number;
  hpKw: number;
  boilerKw: number;
}

/** Hours sorted by heat demand (descending), split into heat pump and boiler, sampled to ~`points`. */
export function loadDurationCurve(hourly: Pick<HourlySeries, "heatKwh" | "hpHeatKwh" | "boilerHeatKwh">, points = 220): DurationPoint[] {
  const order = hourly.heatKwh.map((_, h) => h).sort((a, b) => hourly.heatKwh[b] - hourly.heatKwh[a]);
  const step = Math.max(1, Math.floor(order.length / points));
  const out: DurationPoint[] = [];
  for (let i = 0; i < order.length; i += step) {
    const h = order[i];
    out.push({ hours: i + 1, heatKw: hourly.heatKwh[h], hpKw: hourly.hpHeatKwh[h], boilerKw: hourly.boilerHeatKwh[h] });
  }
  const last = order[order.length - 1];
  if (out.length && out[out.length - 1].hours !== order.length) out.push({ hours: order.length, heatKw: hourly.heatKwh[last], hpKw: hourly.hpHeatKwh[last], boilerKw: hourly.boilerHeatKwh[last] });
  return out;
}

/** Number of hours with demand at or above the demand at the bivalence point. */
export function hoursAbove(heatKwh: readonly number[], thresholdKw: number): number {
  return heatKwh.filter((v) => v >= thresholdKw).length;
}

export interface CurvePoint {
  outdoorC: number;
  flowC: number;
  cop: number;
  capacityKw: number;
}

/** Heating curve, COP and available capacity from −20 °C to +20 °C in 1 K steps. */
export function heatingCurveSeries(b: Pick<BuildingSpec, "designSupplyTempC">, designTempC: number, heatingLimit: number, hpRatedKw: number, a: Assumptions): CurvePoint[] {
  const out: CurvePoint[] = [];
  for (let t = -20; t <= 20; t++) {
    const flowC = heatingCurveC(t, { designOutdoorTempC: designTempC, designSupplyTempC: b.designSupplyTempC, heatingLimitC: heatingLimit, flowTempMinC: a.flowTempMinC });
    out.push({ outdoorC: t, flowC, cop: cop(flowC, t, a.carnotEfficiency), capacityKw: availableCapacityKw(hpRatedKw, t, a.capacitySlope) });
  }
  return out;
}

export interface WeekPoint {
  hour: number;
  label: string;
  pvKw: number;
  loadKw: number;
  socKwh: number;
}

const WEEKDAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Seven days from a given day of the year (0-based). 1 January 2019 was a Tuesday. */
export function weekSlice(hourly: Pick<HourlySeries, "pvKwh" | "loadKwh" | "socKwh">, startDay: number): WeekPoint[] {
  const out: WeekPoint[] = [];
  for (let h = startDay * 24; h < (startDay + 7) * 24; h++) {
    const day = Math.floor(h / 24);
    out.push({ hour: h, label: `${WEEKDAY[(day + 1) % 7]} ${String(h % 24).padStart(2, "0")}:00`, pvKw: hourly.pvKwh[h], loadKw: hourly.loadKwh[h], socKwh: hourly.socKwh[h] });
  }
  return out;
}

/** Winter week 14–20 January, summer week 15–21 July (both Monday to Sunday in 2019). */
export const WINTER_WEEK_START_DAY = 13;
export const SUMMER_WEEK_START_DAY = 195;

export function monthlyRows(monthly: MonthlyResult[]) {
  return monthly.map((m) => ({ ...m, label: MONTH_LABELS[m.month] }));
}

/** Sequential colour for the carpet plot: light to dark blue, t in [0, 1]. */
export function sequentialColor(t: number): string {
  const x = Math.min(1, Math.max(0, t));
  const from = [239, 245, 252];
  const to = [16, 64, 135];
  const c = from.map((f, i) => Math.round(f + (to[i] - f) * x));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}
