import { connection } from "next/server";
import { handle, type IdContext } from "@/server/http";
import { buildingFacts } from "@/server/presenters";
import { getPortfolioService } from "@/server/services";

export async function GET(_request: Request, { params }: IdContext) {
  await connection();
  return handle(async () => {
    const { id } = await params;
    const detail = await (await getPortfolioService()).detail(id);
    return Response.json({
      building: buildingFacts(detail.building, detail.city),
      assumptions: { effective: detail.assumptions, overrides: detail.overrides, portfolioOverrides: detail.portfolioOverrides, updatedAt: detail.assumptionsUpdatedAt },
    });
  });
}
