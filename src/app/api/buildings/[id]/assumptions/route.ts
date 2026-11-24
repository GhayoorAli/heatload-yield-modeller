import { handle, readJson, requireApiToken, type IdContext } from "@/server/http";
import { getPortfolioService } from "@/server/services";

/** Replaces the building's assumption overrides: body { assumptions: { key: value } }. */
export async function PUT(request: Request, { params }: IdContext) {
  return handle(async () => {
    requireApiToken(request);
    const { id } = await params;
    const saved = await (await getPortfolioService()).saveAssumptions(id, await readJson(request));
    return Response.json(saved);
  });
}
