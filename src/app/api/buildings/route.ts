import { connection } from "next/server";
import { handle } from "@/server/http";
import { portfolioItem } from "@/server/presenters";
import { getPortfolioService } from "@/server/services";

export async function GET() {
  await connection();
  return handle(async () => {
    const service = await getPortfolioService();
    return Response.json({ buildings: (await service.list()).map(portfolioItem) });
  });
}
