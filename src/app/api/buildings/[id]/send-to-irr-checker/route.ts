import { handle, requireApiToken, type IdContext } from "@/server/http";
import { getIrrCheckerService } from "@/server/services";

/** Creates a scenario in Project 1 from this building's simulation; 502 when Project 1 is unreachable. */
export async function POST(request: Request, { params }: IdContext) {
  return handle(async () => {
    requireApiToken(request);
    const { id } = await params;
    const result = await (await getIrrCheckerService()).send(id);
    return Response.json(result, { status: 201 });
  });
}
