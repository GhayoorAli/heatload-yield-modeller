import { connection } from "next/server";
import { Suspense } from "react";
import { runValidationAction } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { Card, PageHeader, StatusBadge } from "@/components/ui";
import { formatDateTime, formatDeviation, formatNumber } from "@/lib/format";
import { getValidationService } from "@/server/services";

const KIND_LABELS = { heatLoad: "Heizlast: design heat load", jaz: "Wärmepumpe: Jahresarbeitszahl", pvYield: "Photovoltaik: annual specific yield" } as const;

/** Deviation bar on a ±10 % scale with the ±tolerance band shaded. */
function DeviationBar({ deviation, tolerance }: { deviation: number; tolerance: number }) {
  const scale = 0.1;
  const pos = (v: number) => 50 + (Math.max(-scale, Math.min(scale, v)) / scale) * 50;
  const left = Math.min(pos(0), pos(deviation));
  const width = Math.abs(pos(deviation) - pos(0));
  return (
    <div className="w-48">
      <div className="relative h-3 rounded bg-page" aria-hidden>
        <div className="absolute inset-y-0 bg-green-100" style={{ left: `${pos(-tolerance)}%`, width: `${pos(tolerance) - pos(-tolerance)}%` }} />
        <div className="absolute inset-y-0 w-px bg-ink-3" style={{ left: "50%" }} />
        <div className={`absolute inset-y-0.5 rounded ${Math.abs(deviation) <= tolerance ? "bg-[var(--series-1)]" : "bg-[var(--negative)]"}`} style={{ left: `${left}%`, width: `${Math.max(width, 0.5)}%` }} />
      </div>
      <div className="mt-0.5 flex justify-between text-[10px] text-ink-3" aria-hidden>
        <span>−10 %</span>
        <span>0</span>
        <span>+10 %</span>
      </div>
    </div>
  );
}

async function Results() {
  await connection();
  const service = await getValidationService();
  const results = await service.evaluate();
  const lastRuns = await Promise.all(results.map((r) => service.latestRun(r.reference.id)));
  const passed = results.filter((r) => r.outcome.ok).length;

  return (
    <div className="space-y-6">
      <p className="text-sm" aria-live="polite">
        <StatusBadge status={passed === results.length ? "good" : "critical"}>
          {passed} of {results.length} within tolerance
        </StatusBadge>
      </p>
      <div className="overflow-x-auto rounded-lg border border-line bg-card">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-ink-2">
            <tr className="border-b border-line">
              <th scope="col" className="px-5 py-2.5 font-medium">Reference</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-medium">Reference value</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-medium">Engine value</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-medium">Deviation</th>
              <th scope="col" className="py-2.5 pr-4 font-medium">
                <span className="sr-only">Deviation bar</span>
              </th>
              <th scope="col" className="py-2.5 pr-4 font-medium">Status</th>
              <th scope="col" className="py-2.5 pr-5 font-medium">Last run</th>
            </tr>
          </thead>
          <tbody>
            {results.map(({ reference, outcome }, i) => (
              <tr key={reference.id} className="border-b border-line last:border-0 align-top">
                <th scope="row" className="px-5 py-3 text-left font-medium">
                  {reference.name}
                  <div className="text-xs font-normal text-ink-3">{KIND_LABELS[reference.kind]}</div>
                  <a href={reference.source.url} target="_blank" rel="noreferrer" className="text-xs font-normal text-accent underline">
                    Source: {reference.source.publisher}, {reference.source.year}
                  </a>
                </th>
                <td className="tabular py-3 pr-4 text-right">
                  {formatNumber(outcome.referenceValue, 2)} {reference.unit}
                </td>
                <td className="tabular py-3 pr-4 text-right">
                  {formatNumber(outcome.engineValue, 2)} {reference.unit}
                </td>
                <td className="tabular py-3 pr-4 text-right">{formatDeviation(outcome.deviation)}</td>
                <td className="py-3 pr-4">
                  <DeviationBar deviation={outcome.deviation} tolerance={outcome.tolerance} />
                </td>
                <td className="py-3 pr-4">
                  <StatusBadge status={outcome.ok ? "good" : "critical"}>{outcome.ok ? `Within ±${formatNumber(outcome.tolerance * 100)} %` : `Outside ±${formatNumber(outcome.tolerance * 100)} %`}</StatusBadge>
                </td>
                <td className="py-3 pr-5 text-xs text-ink-2">{lastRuns[i] ? `${formatDateTime(lastRuns[i].createdAt)} (v${lastRuns[i].modelVersion})` : "Never stored"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {results.map(({ reference, details }) => (
        <Card key={reference.id} title={reference.name}>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-ink-3">Citation</dt>
              <dd>
                {reference.citation} ({reference.source.location})
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-3">Why this reference</dt>
              <dd className="text-ink-2">{reference.rationale}</dd>
            </div>
            {Object.keys(details).length > 0 && (
              <div>
                <dt className="text-xs text-ink-3">Derived</dt>
                <dd className="tabular">{Object.entries(details).map(([k, v]) => `${k} = ${formatNumber(v, 4)}`).join(", ")}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-ink-3">Documented inputs used</dt>
              <dd>
                <pre className="mt-1 max-h-64 overflow-auto rounded bg-page p-3 font-mono text-xs">{JSON.stringify(reference.inputs, null, 2)}</pre>
              </dd>
            </div>
          </dl>
        </Card>
      ))}
    </div>
  );
}

export default function ValidationPage() {
  return (
    <>
      <PageHeader
        title="Validation"
        description="The engine reproduces three published reference buildings from their documented inputs only. Each must land within ±6 %; the unit tests fail above that."
        actions={
          <form action={runValidationAction}>
            <SubmitButton pendingLabel="Running…">Run and store validation</SubmitButton>
          </form>
        }
      />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-lg border border-line bg-card" />}>
        <Results />
      </Suspense>
    </>
  );
}
