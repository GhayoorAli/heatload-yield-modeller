import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BuildingWorkspace } from "@/components/BuildingWorkspace";
import { DeleteBuildingButton } from "@/components/DeleteBuildingButton";
import { PageHeader, StatusBadge } from "@/components/ui";
import { resolveAssumptions } from "@/domain/assumptions";
import { BAND_LABELS } from "@/domain/building";
import { formatNumber } from "@/lib/format";
import { NotFoundError } from "@/server/errors";
import { getPortfolioService } from "@/server/services";

async function Building({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const service = await getPortfolioService();
  const detail = await service.detail(id).catch((error: unknown) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  });
  const { building, city } = detail;
  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {building.name}
            {building.custom && <StatusBadge status="neutral">Own building</StatusBadge>}
          </span>
        }
        description={`${city.name} · built ${BAND_LABELS[building.constructionBand]} · ${formatNumber(building.bgfM2)} m² BGF · ${building.floors} floors. Change an assumption and every result below is re-simulated instantly in your browser.`}
        actions={
          <div className="flex flex-wrap items-center gap-4">
            {building.custom && <DeleteBuildingButton buildingId={building.id} name={building.name} />}
            <Link href="/" className="text-sm text-ink-2 hover:text-ink">
              ← Portfolio
            </Link>
          </div>
        }
      />
      <BuildingWorkspace
        building={building}
        cityName={city.name}
        climate={detail.climate}
        profiles={detail.profiles}
        baseline={resolveAssumptions(detail.portfolioOverrides)}
        saved={detail.assumptions}
        savedAt={detail.assumptionsUpdatedAt}
      />
    </>
  );
}

export default function BuildingPage({ params }: PageProps<"/buildings/[id]">) {
  return (
    <Suspense fallback={<div className="h-[600px] animate-pulse rounded-lg border border-line bg-card" />}>
      <Building params={params} />
    </Suspense>
  );
}
