import { describe, expect, it } from "vitest";
import { defaultAssumptions } from "@/domain/assumptions";
import { hoursAbove, heatingCurveSeries, loadDurationCurve, sequentialColor, weekSlice } from "./chartData";

describe("chart data", () => {
  it("sorts the load duration curve by demand and keeps both ends", () => {
    const heat = [1, 5, 3, 0];
    const curve = loadDurationCurve({ heatKwh: heat, hpHeatKwh: [1, 4, 3, 0], boilerHeatKwh: [0, 1, 0, 0] }, 10);
    expect(curve.map((p) => p.heatKw)).toEqual([5, 3, 1, 0]);
    expect(curve[0].boilerKw).toBe(1);
    expect(curve[curve.length - 1].hours).toBe(4);
  });

  it("counts hours at or above a threshold", () => {
    expect(hoursAbove([1, 5, 3, 0], 3)).toBe(2);
  });

  it("produces a falling heating curve and a rising COP", () => {
    const series = heatingCurveSeries({ designSupplyTempC: 60 }, -12, 15, 100, defaultAssumptions());
    expect(series).toHaveLength(41);
    expect(series[0].flowC).toBe(60);
    expect(series[40].cop).toBeGreaterThan(series[0].cop);
  });

  it("slices a labelled week", () => {
    const zeros = Array.from({ length: 8760 }, () => 0);
    const week = weekSlice({ pvKwh: zeros, loadKwh: zeros, socKwh: zeros }, 13);
    expect(week).toHaveLength(168);
    expect(week[0].label).toBe("Mon 00:00");
  });

  it("maps 0 and 1 to the ends of the colour ramp", () => {
    expect(sequentialColor(0)).toBe("rgb(239, 245, 252)");
    expect(sequentialColor(2)).toBe("rgb(16, 64, 135)");
  });
});
