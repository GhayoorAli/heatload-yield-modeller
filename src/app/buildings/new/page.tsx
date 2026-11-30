import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { NewBuildingForm } from "@/components/NewBuildingForm";
import { PageHeader } from "@/components/ui";
import { getPortfolioService } from "@/server/services";

async function Form() {
  await connection();
  const cities = await (await getPortfolioService()).cities();
  return <NewBuildingForm cities={cities.map((c) => ({ id: c.id, name: c.name }))} />;
}

export default function NewBuildingPage() {
  return (
    <>
      <PageHeader
        title="Add building"
        description="Enter a building of your own. It is simulated hour by hour like the sample buildings and appears in the portfolio, the comparison and the CSV export."
        actions={
          <Link href="/" className="text-sm text-ink-2 hover:text-ink">
            ← Portfolio
          </Link>
        }
      />
      <Suspense fallback={<div className="h-96 max-w-3xl animate-pulse rounded-lg border border-line bg-card" />}>
        <Form />
      </Suspense>
    </>
  );
}
