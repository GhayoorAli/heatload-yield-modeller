"use client";

import { useDeferredValue, useMemo, useState, useTransition } from "react";
import { saveAssumptionsAction, sendToIrrCheckerAction } from "@/app/actions";
import { ASSUMPTION_GROUPS, ASSUMPTION_KEYS, ASSUMPTIONS, type AssumptionKey, type Assumptions } from "@/domain/assumptions";
import type { BuildingSpec } from "@/domain/building";
import { spaceHeatKw } from "@/domain/heatLoad";
import { checkPlausibility } from "@/domain/plausibility";
import { simulate, type Climate, type Profiles } from "@/domain/simulate";
import { bivalencePointForCoverage, sweepBivalencePoint } from "@/domain/sweep";
import { displayUnit, parseField, toDisplay } from "@/lib/assumptionDisplay";
import { WAVE_LABELS } from "@/domain/waves";
import { heatingCurveSeries, hoursAbove, loadDurationCurve, monthlyRows, SUMMER_WEEK_START_DAY, weekSlice, WINTER_WEEK_START_DAY } from "@/lib/chartData";
import { formatDateTime, formatEnergy, formatNumber, formatPercent, formatUnit } from "@/lib/format";
import { BivalenceSweepChart, CarpetPlot, HeatingCurveChart, LoadDurationChart, MonthlyBalanceChart, WeekChart } from "./charts/BuildingCharts";
import { WaveBadge } from "./WaveBadge";
import { Button, Card, Stat, StatusBadge } from "./ui";

/** Bivalence points shown in the sizing trade-off chart, and re-green's coverage target. */
const SWEEP_RANGE = { fromC: -12, toC: 8, stepK: 1 } as const;
const TARGET_COVERAGE = 0.9;

interface Props {
  building: BuildingSpec;
  cityName: string;
  climate: Climate;
  profiles: Profiles;
  /** Portfolio defaults incl. portfolio overrides: the baseline a building override is measured against. */
  baseline: Assumptions;
  saved: Assumptions;
  savedAt: string | null;
}


function toDraft(a: Assumptions): Record<AssumptionKey, string> {
  return Object.fromEntries(ASSUMPTION_KEYS.map((k) => [k, String(toDisplay(k, a[k]))])) as Record<AssumptionKey, string>;
}

function parseDraft(draft: Record<AssumptionKey, string>, fallback: Assumptions): { values: Assumptions; errors: Partial<Record<AssumptionKey, string>> } {
  const values = { ...fallback };
  const errors: Partial<Record<AssumptionKey, string>> = {};
  for (const key of ASSUMPTION_KEYS) {
    const parsed = parseField(key, draft[key]);
    if ("error" in parsed) errors[key] = parsed.error;
    else values[key] = parsed.value;
  }
  return { values, errors };
}

export function BuildingWorkspace({ building, cityName, climate, profiles, baseline, saved, savedAt }: Props) {
  const [draft, setDraft] = useState(() => toDraft(saved));
  const [lastValid, setLastValid] = useState(saved);
  const { values, errors } = parseDraft(draft, lastValid);
  const assumptions = useDeferredValue(values);
  const [saveState, setSaveState] = useState<{ kind: "idle" | "saved" | "error"; message?: string }>({ kind: "idle", message: savedAt ? `Saved ${formatDateTime(savedAt)}` : undefined });
  const [send, setSend] = useState<{ kind: "idle" | "ok" | "error"; url?: string; message?: string }>({ kind: "idle" });
  const [saving, startSave] = useTransition();
  const [sending, startSend] = useTransition();

  const result = useMemo(() => simulate(building, climate, profiles, assumptions, { hourly: true }), [building, climate, profiles, assumptions]);
  const a = result.annual;
  const hourly = result.hourly;
  const warnings = useMemo(() => checkPlausibility(building, a, assumptions), [building, a, assumptions]);
  const sweep = useMemo(() => sweepBivalencePoint(building, climate, profiles, assumptions, SWEEP_RANGE), [building, climate, profiles, assumptions]);
  const targetPoint = useMemo(() => bivalencePointForCoverage(sweep, TARGET_COVERAGE), [sweep]);
  const dirty = ASSUMPTION_KEYS.some((k) => values[k] !== saved[k]);
  const hasErrors = Object.keys(errors).length > 0;

  const charts = useMemo(() => {
    if (!hourly) return null;
    const bivalenceKw = spaceHeatKw(a.heatLoss.totalWK, a.heatingLimitC, assumptions.bivalencePointC);
    return {
      duration: loadDurationCurve(hourly),
      bivalenceKw,
      bivalenceHours: hoursAbove(hourly.heatKwh, bivalenceKw),
      curve: heatingCurveSeries(building, climate.designTempC, a.heatingLimitC, a.hpRatedKw, assumptions),
      winter: weekSlice(hourly, WINTER_WEEK_START_DAY),
      summer: weekSlice(hourly, SUMMER_WEEK_START_DAY),
      monthly: monthlyRows(result.monthly),
    };
  }, [hourly, a, assumptions, building, climate.designTempC, result.monthly]);

  const update = (key: AssumptionKey, text: string) => {
    const next = { ...draft, [key]: text };
    setDraft(next);
    const parsed = parseDraft(next, lastValid);
    if (!parsed.errors[key]) setLastValid(parsed.values);
    setSaveState({ kind: "idle" });
  };

  const save = () =>
    startSave(async () => {
      const overrides = Object.fromEntries(ASSUMPTION_KEYS.filter((k) => values[k] !== baseline[k]).map((k) => [k, values[k]]));
      const response = await saveAssumptionsAction(building.id, overrides);
      setSaveState(response.ok ? { kind: "saved", message: `Saved ${formatDateTime(response.data.updatedAt)}` } : { kind: "error", message: response.error });
    });

  const reset = () => {
    setDraft(toDraft(baseline));
    setLastValid(baseline);
    setSaveState({ kind: "idle" });
  };

  const sendToIrr = () =>
    startSend(async () => {
      const response = await sendToIrrCheckerAction(building.id);
      setSend(response.ok ? { kind: "ok", url: response.data.url, message: response.data.defaultsSource === "snapshot" ? "Project 1 has no /api/defaults yet; its bundled default values were used." : undefined } : { kind: "error", message: response.error });
    });

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-6">
        <section aria-label="Key results" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Design heat load Φ_HL" value={formatUnit(a.designHeatLoadKw, "kW")} hint={`${formatNumber(a.specificDesignHeatLoadWm2)} W/m² at ${climate.designTempC} °C`} />
          <Stat label="Annual heat demand" value={formatEnergy(a.heatDemandKwh)} hint={`${formatNumber(a.specificHeatDemandKwhM2)} kWh/m²a incl. DHW`} />
          <Stat label="Heat pump (thermal, A7)" value={formatUnit(a.hpRatedKw, "kW")} hint={`Bivalence point ${formatNumber(assumptions.bivalencePointC, 1)} °C`} />
          <Stat label="Coverage by heat pump" value={formatPercent(a.coverage)} hint={`Boiler ${formatEnergy(a.boilerHeatKwh)}`} />
          <Stat label="Jahresarbeitszahl (JAZ)" value={formatNumber(a.jaz, 2)} hint="Compressor only, no auxiliaries" />
          <Stat label="PV capacity" value={formatUnit(a.pvKwp, "kWp")} hint={`${formatNumber(a.pvSpecificYield)} kWh/kWp, east-west 10°`} />
          <Stat label="PV self-consumption" value={formatPercent(a.withBattery.selfConsumptionRatio)} hint={`${formatPercent(a.withoutBattery.selfConsumptionRatio)} without battery · autarky ${formatPercent(a.withBattery.autarky)}`} />
          <Stat label="CO₂ reduction" value={formatPercent(a.co2Reduction)} hint={`${formatNumber(a.co2BeforeT)} → ${formatNumber(a.co2AfterT)} t/a`} />
        </section>

        <Card title="Rollout wave" actions={<WaveBadge wave={a.wave} />}>
          <p className="text-sm text-ink-2">
            {WAVE_LABELS[a.wave]}: coverage {formatPercent(a.coverage)}, JAZ {formatNumber(a.jaz, 2)}, CO₂ reduction {formatPercent(a.co2Reduction)}.
            {a.hoursAboveMaxSupplyTemp > 0 && ` The heating curve exceeds the heat pump's ${assumptions.maxSupplyTempC} °C limit in ${formatNumber(a.hoursAboveMaxSupplyTemp)} heating hours.`}
          </p>
        </Card>

        <Card title="Plausibility check" actions={<StatusBadge status={warnings.some((w) => w.severity === "warning") ? "warning" : warnings.length ? "neutral" : "good"}>{warnings.length === 0 ? "No findings" : `${warnings.length} ${warnings.length === 1 ? "finding" : "findings"}`}</StatusBadge>}>
          {warnings.length === 0 ? (
            <p className="text-sm text-ink-2">All results are inside the usual ranges for an office retrofit.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {warnings.map((w) => (
                <li key={w.code} className="flex gap-2">
                  <span aria-hidden className={w.severity === "warning" ? "text-amber-700" : "text-ink-3"}>
                    {w.severity === "warning" ? "!" : "•"}
                  </span>
                  <span>
                    <span className="font-medium">{w.severity === "warning" ? "Check: " : "Note: "}</span>
                    {w.message}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <BivalenceSweepChart points={sweep} currentC={assumptions.bivalencePointC} />
          <p className="mt-2 text-sm text-ink-2">
            {targetPoint
              ? `A bivalence point of ${formatNumber(targetPoint.bivalencePointC)} °C still covers ${formatPercent(targetPoint.coverage)} of the heat with a ${formatNumber(targetPoint.hpRatedKw)} kW heat pump (now ${formatNumber(a.hpRatedKw)} kW for ${formatPercent(a.coverage)}).`
              : `No bivalence point between ${SWEEP_RANGE.fromC} and ${SWEEP_RANGE.toC} °C reaches ${formatPercent(TARGET_COVERAGE, 0)} coverage.`}{" "}
            {targetPoint && targetPoint.bivalencePointC !== assumptions.bivalencePointC && (
              <button type="button" className="font-medium text-accent underline" onClick={() => update("bivalencePointC", String(targetPoint.bivalencePointC))}>
                Use {formatNumber(targetPoint.bivalencePointC)} °C
              </button>
            )}
          </p>
        </Card>

        {charts && hourly && (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <LoadDurationChart points={charts.duration} bivalenceHours={charts.bivalenceHours} bivalenceKw={charts.bivalenceKw} />
              </Card>
              <Card>
                <HeatingCurveChart points={charts.curve} maxSupplyTempC={assumptions.maxSupplyTempC} />
              </Card>
            </div>
            <Card>
              <CarpetPlot heatKwh={hourly.heatKwh} />
            </Card>
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <WeekChart title="Typical winter week (14–20 January)" points={charts.winter} batteryKwh={a.batteryKwh} />
              </Card>
              <Card>
                <WeekChart title="Typical summer week (15–21 July)" points={charts.summer} batteryKwh={a.batteryKwh} />
              </Card>
            </div>
            <Card>
              <MonthlyBalanceChart monthly={charts.monthly} />
              <MonthlyTable monthly={charts.monthly} />
            </Card>
          </>
        )}

        <Card title="Building facts">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm md:grid-cols-3">
            <Fact label="City" value={`${cityName} (θ_e ${climate.designTempC} °C)`} />
            <Fact label="Gross floor area" value={formatUnit(building.bgfM2, "m²")} />
            <Fact label="Floors" value={String(building.floors)} />
            <Fact label="Roof area" value={formatUnit(building.roofAreaM2, "m²")} />
            <Fact label="Window ratio" value={formatPercent(building.windowRatio, 0)} />
            <Fact label="U wall / roof / window / floor" value={`${building.uValues.wall} / ${building.uValues.roof} / ${building.uValues.window} / ${building.uValues.floor} W/m²K`} />
            <Fact label="Air change" value={`${building.airChange} 1/h, heat recovery ${formatPercent(building.heatRecovery, 0)}`} />
            <Fact label="Design supply temperature" value={`${building.designSupplyTempC} °C`} />
            <Fact label="Boiler efficiency" value={formatPercent(building.boilerEfficiency, 0)} />
            <Fact label="Tenant electricity" value={formatEnergy(building.electricityKwhA)} />
            <Fact label="Hot water" value={formatEnergy(building.dhwKwhA)} />
            <Fact label="Battery" value={formatUnit(a.batteryKwh, "kWh")} />
          </dl>
        </Card>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
        <Card title="Project 1">
          <p className="mb-3 text-sm text-ink-2">Creates a ready-to-evaluate business case in the Retrofit IRR Checker from the current saved simulation.</p>
          <Button variant="primary" onClick={sendToIrr} disabled={sending}>
            {sending ? "Sending…" : "Send to IRR Checker"}
          </Button>
          <div aria-live="polite" className="mt-3 text-sm">
            {send.kind === "ok" && send.url && (
              <p>
                <span aria-hidden>✓ </span>Scenario created:{" "}
                <a href={send.url} className="font-medium text-accent underline" target="_blank" rel="noreferrer">
                  Open in IRR Checker
                </a>
                {send.message && <span className="mt-1 block text-xs text-ink-3">{send.message}</span>}
              </p>
            )}
            {send.kind === "error" && (
              <p role="alert" className="text-critical">
                <span aria-hidden>✕ </span>
                {send.message}
              </p>
            )}
          </div>
        </Card>

        <Card
          title="Assumptions"
          actions={
            <div className="flex gap-2">
              <Button onClick={reset} disabled={saving}>
                Reset
              </Button>
              <Button variant="primary" onClick={save} disabled={saving || hasErrors || !dirty}>
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          }
        >
          <p className="mb-3 text-xs text-ink-3" aria-live="polite">
            {saveState.kind === "error" ? <span className="text-critical">✕ {saveState.message}</span> : dirty ? "Unsaved changes. Results update as you type." : (saveState.message ?? "Portfolio defaults.")}
          </p>
          <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
            {ASSUMPTION_GROUPS.map((group) => (
              <fieldset key={group.id}>
                <legend className="mb-2 text-xs font-semibold tracking-wide text-ink-2 uppercase">{group.label}</legend>
                <div className="space-y-2.5">
                  {ASSUMPTION_KEYS.filter((k) => ASSUMPTIONS[k].group === group.id).map((key) => (
                    <label key={key} className="block text-sm">
                      <span className="flex justify-between gap-2">
                        <span>{ASSUMPTIONS[key].label}</span>
                        <span className="text-xs text-ink-3">{displayUnit(key)}</span>
                      </span>
                      <input
                        type="number"
                        step="any"
                        inputMode="decimal"
                        value={draft[key]}
                        onChange={(e) => update(key, e.target.value)}
                        aria-invalid={errors[key] ? true : undefined}
                        aria-describedby={errors[key] ? `${key}-error` : undefined}
                        className={`tabular mt-1 h-8 w-full rounded-md border bg-card px-2 text-sm ${errors[key] ? "border-critical" : "border-line"}`}
                      />
                      {errors[key] && (
                        <span id={`${key}-error`} className="mt-0.5 block text-xs text-critical">
                          {errors[key]}
                        </span>
                      )}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
        </Card>
      </aside>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd className="tabular">{value}</dd>
    </div>
  );
}

function MonthlyTable({ monthly }: { monthly: ReturnType<typeof monthlyRows> }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full text-xs">
        <caption className="sr-only">Monthly energy balance in kWh</caption>
        <thead className="text-ink-2">
          <tr className="border-b border-line">
            <th scope="col" className="py-1.5 pr-3 text-left font-medium">
              kWh
            </th>
            {monthly.map((m) => (
              <th key={m.month} scope="col" className="py-1.5 pr-2 text-right font-medium">
                {m.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular">
          {(
            [
              ["Heat demand", (m) => m.spaceHeatKwh + m.dhwKwh],
              ["Heat pump heat", (m) => m.hpHeatKwh],
              ["Boiler heat", (m) => m.boilerHeatKwh],
              ["Heat pump electricity", (m) => m.hpElectricityKwh],
              ["PV generation", (m) => m.pvKwh],
              ["Grid import", (m) => m.gridImportKwh],
            ] as const satisfies readonly (readonly [string, (m: (typeof monthly)[number]) => number])[]
          ).map(([label, pick]) => (
            <tr key={label} className="border-b border-line last:border-0">
              <th scope="row" className="py-1.5 pr-3 text-left font-normal text-ink-2 whitespace-nowrap">
                {label}
              </th>
              {monthly.map((m) => (
                <td key={m.month} className="py-1.5 pr-2 text-right">
                  {formatNumber(pick(m))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
