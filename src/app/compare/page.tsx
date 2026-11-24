import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import { WaveBadge } from "@/components/WaveBadge";
import { BAND_LABELS } from "@/domain/building";
import type { AnnualResult } from "@/domain/simulate";
import { formatEnergy, formatNumber, formatPercent } from "@/lib/format";
import { parseCompareIds } from "@/lib/waves";
import { getPortfolioService } from "@/server/services";

const ROWS: { label: string; render: (a: AnnualResult) => string }[] = [
  { label: "Design heat load", render: (a) => `${formatNumber(a.designHeatLoadKw)} kW` },
  { label: "Specific design heat load", render: (a) => `${formatNumber(a.specificDesignHeatLoadWm2)} W/m²` },
  { label: "Annual heat demand", render: (a) => formatEnergy(a.heatDemandKwh) },
  { label: "Heat pump capacity", render: (a) => `${formatNumber(a.hpRatedKw)} kW` },
  { label: "Coverage", render: (a) => formatPercent(a.coverage) },
  { label: "JAZ", render: (a) => formatNumber(a.jaz, 2) },
  { label: "PV capacity", render: (a) => `${formatNumber(a.pvKwp)} kWp` },
  { label: "PV specific yield", render: (a) => `${formatNumber(a.pvSpecificYield)} kWh/kWp` },
  { label: "Self-consumption", render: (a) => formatPercent(a.withBattery.selfConsumptionRatio) },
  { label: "Autarky", render: (a) => formatPercent(a.withBattery.autarky) },
  { label: "CO₂ before", render: (a) => `${formatNumber(a.co2BeforeT)} t/a` },
  { label: "CO₂ after", render: (a) => `${formatNumber(a.co2AfterT)} t/a` },
  { label: "CO₂ reduction", render: (a) => formatPercent(a.co2Reduction) },
];

async function Comparison({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const ids = parseCompareIds((await searchParams).ids);
  const rows = (await (await getPortfolioService()).list()).filter((r) => ids.includes(r.building.id));
  if (rows.length < 2) {
    return (
      <p className="rounded-lg border border-dashed border-line bg-card px-6 py-10 text-center text-sm text-ink-2">
        Select two to four buildings on the <Link href="/" className="underline">portfolio</Link> to compare them.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left">
            <td className="px-5 py-3" />
            {rows.map((r) => (
              <th key={r.building.id} scope="col" className="px-4 py-3 font-semibold">
                <Link href={`/buildings/${r.building.id}`} className="hover:underline">
                  {r.building.name}
                </Link>
                <div className="text-xs font-normal text-ink-3">
                  {r.city.name} · {BAND_LABELS[r.building.constructionBand]}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.label} className="border-b border-line">
              <th scope="row" className="px-5 py-2 text-left font-normal text-ink-2">
                {row.label}
              </th>
              {rows.map((r) => (
                <td key={r.building.id} className="tabular px-4 py-2">
                  {row.render(r.annual)}
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="row" className="px-5 py-2 text-left font-normal text-ink-2">
              Wave
            </th>
            {rows.map((r) => (
              <td key={r.building.id} className="px-4 py-2">
                <WaveBadge wave={r.annual.wave} />
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export default function ComparePage({ searchParams }: PageProps<"/compare">) {
  return (
    <>
      <PageHeader title="Compare buildings" />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg border border-line bg-card" />}>
        <Comparison searchParams={searchParams} />
      </Suspense>
    </>
  );
}
