import { connection } from "next/server";
import { handle, requireApiToken, type IdContext } from "@/server/http";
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

/** Deletes a building the user added; sample buildings answer 403. */
export async function DELETE(request: Request, { params }: IdContext) {
  return handle(async () => {
    requireApiToken(request);
    const { id } = await params;
    await (await getPortfolioService()).deleteBuilding(id);
    return new Response(null, { status: 204 });
  });
}
