import { connection } from "next/server";
import { handle, type IdContext } from "@/server/http";
import { getPortfolioService } from "@/server/services";

/** Annual and monthly results; `?hourly=1` adds the 8,760-hour series. */
export async function GET(request: Request, { params }: IdContext) {
  await connection();
  return handle(async () => {
    const { id } = await params;
    const hourly = new URL(request.url).searchParams.get("hourly") === "1";
    const { detail, result } = await (await getPortfolioService()).simulation(id, { hourly });
    return Response.json({ buildingId: detail.building.id, assumptions: detail.assumptions, ...result });
  });
}
