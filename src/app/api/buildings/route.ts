import { connection } from "next/server";
import { handle, readJson, requireApiToken } from "@/server/http";
import { buildingFacts, portfolioItem } from "@/server/presenters";
import { getPortfolioService } from "@/server/services";

export async function GET() {
  await connection();
  return handle(async () => {
    const service = await getPortfolioService();
    return Response.json({ buildings: (await service.list()).map(portfolioItem) });
  });
}

/** Adds a building of the user's own. Only name, cityId, constructionBand, bgfM2 and floors are required. */
export async function POST(request: Request) {
  return handle(async () => {
    requireApiToken(request);
    const service = await getPortfolioService();
    const created = await service.createBuilding(await readJson(request));
    const detail = await service.detail(String(created.id));
    return Response.json({ building: buildingFacts(detail.building, detail.city) }, { status: 201, headers: { location: `/api/buildings/${created.id}` } });
  });
}
