import { connection } from "next/server";
import { handle, readJson, requireApiToken } from "@/server/http";
import { getPortfolioService } from "@/server/services";

/** Portfolio-wide assumption overrides and the effective defaults. */
export async function GET() {
  await connection();
  return handle(async () => Response.json(await (await getPortfolioService()).portfolioAssumptions()));
}

/** Replaces the portfolio-wide overrides: body { assumptions: { key: value } }. Building overrides still win. */
export async function PUT(request: Request) {
  return handle(async () => {
    requireApiToken(request);
    return Response.json(await (await getPortfolioService()).savePortfolioAssumptions(await readJson(request)));
  });
}
