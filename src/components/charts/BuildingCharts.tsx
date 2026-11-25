"use client";

import { useEffect, useRef } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthlyResult } from "@/domain/simulate";
import { MONTH_LABELS } from "@/domain/simulate";
import type { SweepPoint } from "@/domain/sweep";
import { sequentialColor, type CurvePoint, type DurationPoint, type WeekPoint } from "@/lib/chartData";
import { formatCompact, formatNumber } from "@/lib/format";

const AXIS = { stroke: "var(--text-muted)", fontSize: 12, tickLine: false, axisLine: false } as const;
const TOOLTIP_STYLE = { borderRadius: 8, border: "1px solid var(--border)", fontSize: 12 } as const;
/** Legend text in the normal text colour, not the series colour. */
const legendText = (value: string) => <span style={{ color: "var(--text-secondary)", fontSize: 12 }}>{value}</span>;

export function LoadDurationChart({ points, bivalenceHours, bivalenceKw }: { points: DurationPoint[]; bivalenceHours: number; bivalenceKw: number }) {
  return (
    <figure>
      <figcaption className="mb-3 text-sm font-medium">Load duration curve: heat pump and boiler</figcaption>
      <div className="h-64">
        <ResponsiveContainer>
          <AreaChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 8 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="hours" type="number" domain={[0, 8760]} ticks={[0, 2000, 4000, 6000, 8000]} {...AXIS} tickFormatter={(h: number) => `${formatCompact(h)} h`} />
            <YAxis {...AXIS} width={56} tickFormatter={(v: number) => `${formatCompact(v)}`} label={{ value: "kW", angle: -90, position: "insideLeft", fontSize: 12, fill: "var(--text-muted)" }} />
            <Tooltip contentStyle={TOOLTIP_STYLE} labelFormatter={(h) => `Hour rank ${formatNumber(Number(h))}`} formatter={(v, name) => [`${formatNumber(Number(v), 1)} kW`, name]} />
            <Legend formatter={legendText} />
            <Area type="stepAfter" dataKey="hpKw" name="Heat pump" stackId="1" stroke="var(--series-1)" fill="var(--series-1)" fillOpacity={0.55} isAnimationActive={false} />
            <Area type="stepAfter" dataKey="boilerKw" name="Gas boiler" stackId="1" stroke="var(--series-2)" fill="var(--series-2)" fillOpacity={0.55} isAnimationActive={false} />
            <ReferenceLine
              x={bivalenceHours}
              stroke="var(--text-secondary)"
              strokeDasharray="4 4"
              label={{ value: `Bivalence point: ${formatNumber(bivalenceHours)} h above ${formatNumber(bivalenceKw)} kW`, position: "insideTopLeft", fontSize: 12, fill: "var(--text-secondary)" }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-xs text-ink-3">
        All 8,760 hours sorted by heat demand. Left of the dashed line demand exceeds the heat pump&apos;s design point; the boiler covers the peak.
      </p>
    </figure>
  );
}

export function HeatingCurveChart({ points, maxSupplyTempC }: { points: CurvePoint[]; maxSupplyTempC: number }) {
  return (
    <figure>
      <figcaption className="mb-3 text-sm font-medium">Heating curve and COP over outdoor temperature</figcaption>
      <div className="h-64">
        <ResponsiveContainer>
          <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 8 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="outdoorC" type="number" domain={[-20, 20]} ticks={[-20, -10, 0, 10, 20]} {...AXIS} tickFormatter={(t: number) => `${t} °C`} />
            <YAxis yAxisId="t" {...AXIS} width={48} domain={[20, 80]} tickFormatter={(v: number) => `${v} °C`} />
            <YAxis yAxisId="cop" orientation="right" {...AXIS} width={36} domain={[1, 7]} />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelFormatter={(t) => `Outdoor ${t} °C`}
              formatter={(v, name) => [name === "COP" ? formatNumber(Number(v), 2) : `${formatNumber(Number(v), 1)} °C`, name]}
            />
            <Legend formatter={legendText} />
            <ReferenceLine yAxisId="t" y={maxSupplyTempC} stroke="var(--text-secondary)" strokeDasharray="4 4" label={{ value: `T_max ${maxSupplyTempC} °C`, position: "insideTopLeft", fontSize: 12, fill: "var(--text-secondary)" }} />
            <Line yAxisId="t" dataKey="flowC" name="Supply temperature" stroke="var(--series-2)" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line yAxisId="cop" dataKey="cop" name="COP" stroke="var(--series-1)" strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-xs text-ink-3">Left axis supply temperature, right axis COP. Above T_max the heat pump stops and the boiler takes over.</p>
    </figure>
  );
}

/** 365 × 24 heat-demand heatmap on a canvas; the monthly table beside it carries the numbers. */
export function CarpetPlot({ heatKwh }: { heatKwh: readonly number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const max = heatKwh.reduce((m, v) => Math.max(m, v), 0);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, 365, 24);
    for (let h = 0; h < heatKwh.length; h++) {
      ctx.fillStyle = max > 0 ? sequentialColor(heatKwh[h] / max) : sequentialColor(0);
      ctx.fillRect(Math.floor(h / 24), h % 24, 1, 1);
    }
  }, [heatKwh, max]);

  return (
    <figure>
      <figcaption className="mb-3 text-sm font-medium">Carpet plot: heat demand by day and hour (UTC)</figcaption>
      <div className="flex gap-2">
        <div className="flex flex-col justify-between py-0.5 text-[11px] text-ink-3" aria-hidden>
          <span>00</span>
          <span>12</span>
          <span>23</span>
        </div>
        <div className="flex-1">
          <canvas
            ref={ref}
            width={365}
            height={24}
            role="img"
            aria-label={`Heat demand for 365 days by 24 hours, peak ${formatNumber(max)} kW`}
            className="h-40 w-full rounded border border-line [image-rendering:pixelated]"
          />
          <div className="mt-1 flex justify-between text-[11px] text-ink-3" aria-hidden>
            {MONTH_LABELS.map((m) => (
              <span key={m}>{m}</span>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs text-ink-3">
        <span>0 kW</span>
        <span aria-hidden className="h-2 w-32 rounded" style={{ background: `linear-gradient(to right, ${sequentialColor(0)}, ${sequentialColor(1)})` }} />
        <span>{formatNumber(max)} kW</span>
      </div>
    </figure>
  );
}

export function WeekChart({ title, points, batteryKwh }: { title: string; points: WeekPoint[]; batteryKwh: number }) {
  return (
    <figure>
      <figcaption className="mb-3 text-sm font-medium">{title}</figcaption>
      <div className="h-56">
        <ResponsiveContainer>
          <ComposedChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 8 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="label" {...AXIS} interval={23} tickFormatter={(l: string) => l.slice(0, 3)} />
            <YAxis yAxisId="kw" {...AXIS} width={48} tickFormatter={(v: number) => formatCompact(v)} />
            <YAxis yAxisId="soc" orientation="right" {...AXIS} width={48} domain={[0, Math.max(1, batteryKwh)]} tickFormatter={(v: number) => formatCompact(v)} />
            <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v, name) => [`${formatNumber(Number(v), 1)} ${name === "Battery SOC" ? "kWh" : "kW"}`, name]} />
            <Legend formatter={legendText} />
            <Area yAxisId="kw" dataKey="pvKw" name="PV" stroke="var(--series-4)" fill="var(--series-4)" fillOpacity={0.35} isAnimationActive={false} />
            <Line yAxisId="kw" dataKey="loadKw" name="Load incl. heat pump" stroke="var(--series-1)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
            {batteryKwh > 0 && <Line yAxisId="soc" dataKey="socKwh" name="Battery SOC" stroke="var(--series-3)" strokeWidth={1.5} strokeDasharray="3 3" dot={false} isAnimationActive={false} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

export function MonthlyBalanceChart({ monthly }: { monthly: (MonthlyResult & { label: string })[] }) {
  return (
    <figure>
      <figcaption className="mb-3 text-sm font-medium">Monthly heat supply and PV generation</figcaption>
      <div className="h-60">
        <ResponsiveContainer>
          <BarChart data={monthly} margin={{ top: 8, right: 12, bottom: 0, left: 8 }} barGap={2}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="label" {...AXIS} />
            <YAxis {...AXIS} width={56} tickFormatter={(v: number) => formatCompact(v)} label={{ value: "kWh", angle: -90, position: "insideLeft", fontSize: 12, fill: "var(--text-muted)" }} />
            <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "var(--grid)" }} formatter={(v, name) => [`${formatNumber(Number(v))} kWh`, name]} />
            <Legend formatter={legendText} />
            <Bar dataKey="hpHeatKwh" name="Heat from heat pump" stackId="heat" fill="var(--series-1)" isAnimationActive={false} />
            <Bar dataKey="boilerHeatKwh" name="Heat from boiler" stackId="heat" fill="var(--series-2)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="pvKwh" name="PV generation" fill="var(--series-4)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

/** Heat pump size and coverage over the bivalence point: the sizing trade-off. */
export function BivalenceSweepChart({ points, currentC }: { points: SweepPoint[]; currentC: number }) {
  const data = points.map((p) => ({ ...p, coveragePct: p.coverage * 100 }));
  return (
    <figure>
      <figcaption className="mb-3 text-sm font-medium">Sizing trade-off: heat pump size and coverage over the bivalence point</figcaption>
      <div className="h-60">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 8 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="bivalencePointC" type="number" domain={["dataMin", "dataMax"]} {...AXIS} tickFormatter={(t: number) => `${t} °C`} />
            <YAxis yAxisId="kw" {...AXIS} width={56} tickFormatter={(v: number) => formatCompact(v)} label={{ value: "kW", angle: -90, position: "insideLeft", fontSize: 12, fill: "var(--text-muted)" }} />
            <YAxis yAxisId="cov" orientation="right" {...AXIS} width={48} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v: number) => `${v} %`} />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelFormatter={(t) => `Bivalence point ${t} °C`}
              formatter={(v, name) => [name === "Coverage" ? `${formatNumber(Number(v), 1)} %` : `${formatNumber(Number(v))} kW`, name]}
            />
            <Legend formatter={legendText} />
            <ReferenceLine yAxisId="cov" y={90} stroke="var(--text-secondary)" strokeDasharray="4 4" label={{ value: "90 % target", position: "insideBottomLeft", fontSize: 12, fill: "var(--text-secondary)" }} />
            <ReferenceLine yAxisId="kw" x={currentC} stroke="var(--text-secondary)" label={{ value: "Current", position: "insideTopRight", fontSize: 12, fill: "var(--text-secondary)" }} />
            <Line yAxisId="kw" dataKey="hpRatedKw" name="Heat pump size" stroke="var(--series-1)" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line yAxisId="cov" dataKey="coveragePct" name="Coverage" stroke="var(--series-2)" strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
