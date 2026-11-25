import { connection } from "next/server";
import { handle } from "@/server/http";
import { portfolioCsv } from "@/server/presenters";
import { getPortfolioService } from "@/server/services";

/** Portfolio KPIs as a CSV download. */
export async function GET() {
  await connection();
  return handle(async () => {
    const rows = await (await getPortfolioService()).list();
    return new Response(portfolioCsv(rows), {
      headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="heatload-portfolio.csv"' },
    });
  });
}
