"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BAND_LABELS, CONSTRUCTION_BANDS, type ConstructionBand } from "@/domain/building";
import { WAVE_LABELS, WAVES, type Wave } from "@/domain/waves";
import { formatNumber, formatPercent } from "@/lib/format";
import { MAX_COMPARE } from "@/lib/waves";
import { WaveBadge } from "./WaveBadge";
import { buttonClass, StatusBadge } from "./ui";

export interface PortfolioTableRow {
  id: number;
  name: string;
  /** Added by the user, not one of the sample buildings. */
  custom: boolean;
  city: string;
  band: ConstructionBand;
  bgfM2: number;
  designHeatLoadKw: number;
  specificHeatDemandKwhM2: number;
  heatPumpKw: number;
  bivalencePointC: number;
  coverage: number;
  jaz: number | null;
  pvKwp: number;
  selfConsumption: number;
  co2Reduction: number;
  wave: Wave;
  /** Plausibility messages; `checks` counts those of severity "warning". */
  notes: string[];
  checks: number;
}

type SortKey = Exclude<keyof PortfolioTableRow, "id" | "custom" | "notes" | "checks">;

const COLUMNS: { key: SortKey; label: string; numeric: boolean; render: (r: PortfolioTableRow) => string }[] = [
  { key: "name", label: "Building", numeric: false, render: (r) => r.name },
  { key: "city", label: "City", numeric: false, render: (r) => r.city },
  { key: "band", label: "Built", numeric: false, render: (r) => BAND_LABELS[r.band] },
  { key: "bgfM2", label: "BGF m²", numeric: true, render: (r) => formatNumber(r.bgfM2) },
  { key: "designHeatLoadKw", label: "Φ_HL kW", numeric: true, render: (r) => formatNumber(r.designHeatLoadKw) },
  { key: "specificHeatDemandKwhM2", label: "Heat kWh/m²a", numeric: true, render: (r) => formatNumber(r.specificHeatDemandKwhM2) },
  { key: "heatPumpKw", label: "HP kW", numeric: true, render: (r) => formatNumber(r.heatPumpKw) },
  { key: "bivalencePointC", label: "θ_biv °C", numeric: true, render: (r) => formatNumber(r.bivalencePointC, 1) },
  { key: "coverage", label: "Coverage", numeric: true, render: (r) => formatPercent(r.coverage) },
  { key: "jaz", label: "JAZ", numeric: true, render: (r) => formatNumber(r.jaz, 2) },
  { key: "pvKwp", label: "PV kWp", numeric: true, render: (r) => formatNumber(r.pvKwp) },
  { key: "selfConsumption", label: "Self-cons.", numeric: true, render: (r) => formatPercent(r.selfConsumption) },
  { key: "co2Reduction", label: "CO₂ −", numeric: true, render: (r) => formatPercent(r.co2Reduction) },
];

const BAND_ORDER = Object.fromEntries(CONSTRUCTION_BANDS.map((b, i) => [b, i]));
const WAVE_ORDER = Object.fromEntries(WAVES.map((w, i) => [w, i]));

function compare(a: PortfolioTableRow, b: PortfolioTableRow, key: SortKey | "wave"): number {
  if (key === "band") return BAND_ORDER[a.band] - BAND_ORDER[b.band];
  if (key === "wave") return WAVE_ORDER[a.wave] - WAVE_ORDER[b.wave];
  const x = a[key];
  const y = b[key];
  if (typeof x === "number" || typeof y === "number") return (Number(x ?? -Infinity) || 0) - (Number(y ?? -Infinity) || 0);
  return String(x).localeCompare(String(y), "de");
}

const selectClass = "h-9 rounded-md border border-line bg-card px-2.5 text-sm";

export function PortfolioTable({ rows }: { rows: PortfolioTableRow[] }) {
  const [city, setCity] = useState("");
  const [band, setBand] = useState("");
  const [wave, setWave] = useState("");
  const [sort, setSort] = useState<{ key: SortKey | "wave"; dir: 1 | -1 }>({ key: "name", dir: 1 });
  const [selected, setSelected] = useState<number[]>([]);

  const cities = useMemo(() => [...new Set(rows.map((r) => r.city))], [rows]);
  const visible = useMemo(
    () =>
      rows
        .filter((r) => (!city || r.city === city) && (!band || r.band === band) && (!wave || r.wave === wave))
        .sort((a, b) => compare(a, b, sort.key) * sort.dir || a.id - b.id),
    [rows, city, band, wave, sort],
  );

  const toggle = (id: number) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id].slice(-MAX_COMPARE)));
  const sortBy = (key: SortKey | "wave") => setSort((cur) => ({ key, dir: cur.key === key ? (cur.dir === 1 ? -1 : 1) : 1 }));
  const ariaSort = (key: SortKey | "wave") => (sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : "none");

  const header = (key: SortKey | "wave", label: string, numeric: boolean) => (
    <th key={key} scope="col" aria-sort={ariaSort(key)} className={`py-2.5 pr-3 font-medium ${numeric ? "text-right" : ""}`}>
      <button type="button" onClick={() => sortBy(key)} className="inline-flex items-center gap-1 hover:text-ink">
        {label}
        <span aria-hidden className="text-ink-3">
          {sort.key === key ? (sort.dir === 1 ? "▲" : "▼") : "↕"}
        </span>
      </button>
    </th>
  );

  return (
    <div className="rounded-lg border border-line bg-card">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line px-5 py-3">
        <div className="flex flex-wrap items-end gap-3 text-sm">
          <label className="flex flex-col gap-1 text-xs text-ink-2">
            City
            <select className={selectClass} value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="">All cities</option>
              {cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-ink-2">
            Construction period
            <select className={selectClass} value={band} onChange={(e) => setBand(e.target.value)}>
              <option value="">All periods</option>
              {CONSTRUCTION_BANDS.map((b) => (
                <option key={b} value={b}>
                  {BAND_LABELS[b]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-ink-2">
            Wave
            <select className={selectClass} value={wave} onChange={(e) => setWave(e.target.value)}>
              <option value="">All waves</option>
              {WAVES.map((w) => (
                <option key={w} value={w}>
                  {WAVE_LABELS[w]}
                </option>
              ))}
            </select>
          </label>
          <p className="pb-2 text-ink-2" aria-live="polite">
            {visible.length} of {rows.length} buildings
          </p>
        </div>
        <Link
          href={`/compare?ids=${selected.join(",")}`}
          aria-disabled={selected.length < 2}
          className={`${buttonClass("primary")} ${selected.length < 2 ? "pointer-events-none opacity-50" : ""}`}
        >
          Compare {selected.length > 0 ? `(${selected.length})` : ""}
        </Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-ink-2">
            <tr className="border-b border-line">
              <th className="w-10 px-4 py-2.5" scope="col">
                <span className="sr-only">Select for comparison</span>
              </th>
              {COLUMNS.map((c) => header(c.key, c.label, c.numeric))}
              {header("wave", "Wave", false)}
              <th scope="col" className="py-2.5 pr-4 font-medium">
                Notes
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.id} className="border-b border-line last:border-0 hover:bg-page">
                <td className="px-4 py-2.5">
                  <input
                    type="checkbox"
                    aria-label={`Select ${row.name} for comparison`}
                    checked={selected.includes(row.id)}
                    onChange={() => toggle(row.id)}
                    className="size-4 accent-[var(--accent)]"
                  />
                </td>
                {COLUMNS.map((c) =>
                  c.key === "name" ? (
                    <th key={c.key} scope="row" className="py-2.5 pr-3 text-left font-medium whitespace-nowrap">
                      <Link href={`/buildings/${row.id}`} className="hover:underline">
                        {row.name}
                      </Link>
                      {row.custom && (
                        <span className="ml-2 align-middle">
                          <StatusBadge status="neutral">Own</StatusBadge>
                        </span>
                      )}
                    </th>
                  ) : (
                    <td key={c.key} className={`py-2.5 pr-3 whitespace-nowrap ${c.numeric ? "tabular text-right" : "text-ink-2"}`}>
                      {c.render(row)}
                    </td>
                  ),
                )}
                <td className="py-2.5 pr-3">
                  <WaveBadge wave={row.wave} />
                </td>
                <td className="py-2.5 pr-4 text-xs whitespace-nowrap text-ink-2" title={row.notes.join("\n")}>
                  {row.notes.length === 0 ? "—" : row.checks > 0 ? <StatusBadge status="warning">{row.checks} to check</StatusBadge> : `${row.notes.length} ${row.notes.length === 1 ? "note" : "notes"}`}
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={COLUMNS.length + 3} className="px-5 py-10 text-center text-ink-2">
                  No building matches these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
