import { connection } from "next/server";
import { handle } from "@/server/http";
import { validationItem } from "@/server/presenters";
import { getValidationService } from "@/server/services";

/** Evaluates the reference cases with the current engine; `lastRun` is the latest stored run. */
export async function GET() {
  await connection();
  return handle(async () => {
    const service = await getValidationService();
    const results = await service.evaluate();
    const items = await Promise.all(results.map(async (r) => validationItem(r.reference, r.outcome, await service.latestRun(r.reference.id))));
    return Response.json({ ok: items.every((i) => i.ok), references: items });
  });
}
