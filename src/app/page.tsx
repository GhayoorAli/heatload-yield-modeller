import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PortfolioTable, type PortfolioTableRow } from "@/components/PortfolioTable";
import { PortfolioSettings } from "@/components/PortfolioSettings";
import { buttonClass, PageHeader, Stat } from "@/components/ui";
import { countBySeverity } from "@/domain/plausibility";
import { WAVE_LABELS, WAVES, type Wave } from "@/domain/waves";
import { formatEnergy, formatNumber, formatPercent } from "@/lib/format";
import { getPortfolioService } from "@/server/services";

async function Portfolio() {
  await connection();
  const service = await getPortfolioService();
  const [rows, portfolio] = await Promise.all([service.list(), service.portfolioAssumptions()]);

  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-line bg-card px-6 py-14 text-center">
        <h2 className="font-semibold">No buildings loaded</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-ink-2">
          Run <code className="font-mono">pnpm db:seed</code> to load the 40 sample buildings, weather and load profiles from <code className="font-mono">data/processed</code>.
        </p>
      </div>
    );
  }

  const sum = (pick: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + pick(r), 0);
  const heat = sum((r) => r.annual.heatDemandKwh);
  const hpHeat = sum((r) => r.annual.hpHeatKwh);
  const hpEl = sum((r) => r.annual.hpElectricityKwh);
  const before = sum((r) => r.annual.co2BeforeT);
  const after = sum((r) => r.annual.co2AfterT);

  const tableRows: PortfolioTableRow[] = rows.map(({ building, city, annual, warnings }) => ({
    id: building.id,
    name: building.name,
    custom: building.custom,
    city: city.name,
    band: building.constructionBand,
    bgfM2: building.bgfM2,
    designHeatLoadKw: annual.designHeatLoadKw,
    specificHeatDemandKwhM2: annual.specificHeatDemandKwhM2,
    heatPumpKw: annual.hpRatedKw,
    bivalencePointC: annual.bivalencePointC,
    coverage: annual.coverage,
    jaz: annual.jaz,
    pvKwp: annual.pvKwp,
    selfConsumption: annual.withBattery.selfConsumptionRatio,
    co2Reduction: annual.co2Reduction,
    wave: annual.wave,
    notes: warnings.map((w) => w.message),
    checks: countBySeverity(warnings, "warning"),
  }));
  const waveCount = (wave: Wave) => rows.filter((r) => r.annual.wave === wave).length;

  return (
    <>
      <section aria-label="Portfolio totals" className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Total heat demand" value={formatEnergy(heat)} hint={`${rows.length} buildings, incl. hot water`} />
        <Stat label="Average JAZ" value={formatNumber(hpEl > 0 ? hpHeat / hpEl : null, 2)} hint="Heat-weighted: Σ heat ÷ Σ electricity" />
        <Stat label="Total PV" value={`${formatNumber(sum((r) => r.annual.pvKwp))} kWp`} hint="East-west, 10° tilt" />
        <Stat label="CO₂ reduction" value={formatPercent(before > 0 ? 1 - after / before : null)} hint={`${formatNumber(before)} → ${formatNumber(after)} t/a`} />
      </section>
      <p className="mb-4 text-sm text-ink-2">
        Rollout waves: {WAVES.map((w) => `${WAVE_LABELS[w]} ${waveCount(w)}`).join(" · ")}
      </p>
      <PortfolioSettings key={JSON.stringify(portfolio.overrides)} effective={portfolio.assumptions} />
      <PortfolioTable rows={tableRows} />
    </>
  );
}

export default function PortfolioPage() {
  return (
    <>
      <PageHeader
        title="Portfolio"
        description="40 sample office buildings in 8 German cities, plus any you add, each simulated hour by hour for one weather year (2019): heat load, bivalent air-water heat pump, rooftop PV and battery."
        actions={
          <>
            <a href="/api/buildings/export" download className={buttonClass()}>
              Export CSV
            </a>
            <Link href="/buildings/new" className={buttonClass("primary")}>
              Add building
            </Link>
          </>
        }
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg border border-line bg-card" />}>
        <Portfolio />
      </Suspense>
    </>
  );
}
