import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createIrrCheckerClient } from "@/server/irrCheckerClient";
import { createIrrCheckerService } from "@/server/irrCheckerService";
import type { PortfolioService } from "@/server/portfolioService";
import type { ValidationService } from "@/server/validationService";
import { startIrrStub, unusedUrl, type Stub } from "./helpers/irrStub";
import { createSeededContext } from "./helpers/testDb";

/**
 * Exercises the real route handlers with Request objects. Only the composition root
 * is swapped so the handlers talk to an in-memory Postgres and a stub Project 1.
 */
let ctx: Awaited<ReturnType<typeof createSeededContext>>;
let irrUrl = "";

vi.mock("next/server", async (importOriginal) => ({ ...(await importOriginal<typeof import("next/server")>()), connection: async () => {} }));
vi.mock("@/server/services", () => ({
  getPortfolioService: async (): Promise<PortfolioService> => ctx.portfolio,
  getValidationService: async (): Promise<ValidationService> => ctx.validation,
  getIrrCheckerService: async () => createIrrCheckerService({ portfolio: ctx.portfolio, client: createIrrCheckerClient({ baseUrl: irrUrl, token: process.env.IRR_CHECKER_API_TOKEN || undefined }) }),
}));

const buildingsRoute = await import("@/app/api/buildings/route");
const buildingRoute = await import("@/app/api/buildings/[id]/route");
const simulationRoute = await import("@/app/api/buildings/[id]/simulation/route");
const assumptionsRoute = await import("@/app/api/buildings/[id]/assumptions/route");
const sendRoute = await import("@/app/api/buildings/[id]/send-to-irr-checker/route");
const validationRoute = await import("@/app/api/validation/route");
const exportRoute = await import("@/app/api/buildings/export/route");
const portfolioAssumptionsRoute = await import("@/app/api/assumptions/route");

const BASE = "http://localhost/api";
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const put = (id: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`${BASE}/buildings/${id}/assumptions`, { method: "PUT", body: typeof body === "string" ? body : JSON.stringify(body), headers: { "content-type": "application/json", ...headers } });
const post = (id: string, headers: Record<string, string> = {}) => new Request(`${BASE}/buildings/${id}/send-to-irr-checker`, { method: "POST", headers });

beforeAll(async () => {
  ctx = await createSeededContext();
});

afterAll(async () => {
  await ctx.close();
});

beforeEach(() => {
  vi.stubEnv("API_TOKEN", "");
  vi.stubEnv("IRR_CHECKER_API_TOKEN", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/buildings", () => {
  it("lists 40 buildings with annual KPIs", async () => {
    const response = await buildingsRoute.GET();
    expect(response.status).toBe(200);
    const { buildings } = await response.json();
    expect(buildings).toHaveLength(40);
    expect(buildings[0].kpis).toHaveProperty("jaz");
    expect(buildings[0].kpis).toHaveProperty("wave");
    expect(Array.isArray(buildings[0].warnings)).toBe(true);
  });
});

describe("GET /api/buildings/:id", () => {
  it("returns facts and effective assumptions", async () => {
    const response = await buildingRoute.GET(new Request(`${BASE}/buildings/1`), params("1"));
    const body = await response.json();
    expect(body.building.name).toBe("Office Frankfurt 1");
    expect(body.building.city.designTempC).toBe(-12);
    expect(body.assumptions.effective.carnotEfficiency).toBe(0.43);
  });

  it("answers 404 for unknown and malformed ids", async () => {
    expect((await buildingRoute.GET(new Request(`${BASE}/buildings/404`), params("404"))).status).toBe(404);
    expect((await buildingRoute.GET(new Request(`${BASE}/buildings/x1`), params("x1"))).status).toBe(404);
  });
});

describe("GET /api/buildings/:id/simulation", () => {
  it("returns annual and monthly results without hourly data by default", async () => {
    const body = await (await simulationRoute.GET(new Request(`${BASE}/buildings/2/simulation`), params("2"))).json();
    expect(body.monthly).toHaveLength(12);
    expect(body.annual.heatDemandKwh).toBeGreaterThan(0);
    expect(body.hourly).toBeUndefined();
  });

  it("adds the 8,760-hour series with ?hourly=1", async () => {
    const body = await (await simulationRoute.GET(new Request(`${BASE}/buildings/2/simulation?hourly=1`), params("2"))).json();
    expect(body.hourly.heatKwh).toHaveLength(8760);
  });
});

describe("PUT /api/buildings/:id/assumptions", () => {
  it("saves validated overrides and changes the simulation", async () => {
    const before = await (await simulationRoute.GET(new Request(`${BASE}/buildings/7/simulation`), params("7"))).json();
    const response = await assumptionsRoute.PUT(put("7", { assumptions: { bivalencePointC: 0 } }), params("7"));
    expect(response.status).toBe(200);
    expect((await response.json()).assumptions.bivalencePointC).toBe(0);
    const after = await (await simulationRoute.GET(new Request(`${BASE}/buildings/7/simulation`), params("7"))).json();
    expect(after.annual.hpRatedKw).toBeLessThan(before.annual.hpRatedKw);
  });

  it("answers 400 with Zod field paths", async () => {
    const response = await assumptionsRoute.PUT(put("7", { assumptions: { bivalencePointC: 99 } }), params("7"));
    expect(response.status).toBe(400);
    expect((await response.json()).issues).toEqual([expect.objectContaining({ path: "assumptions.bivalencePointC" })]);
  });

  it("answers 400 for a body that is not JSON", async () => {
    expect((await assumptionsRoute.PUT(put("7", "{nope"), params("7"))).status).toBe(400);
  });

  it("answers 404 for an unknown building", async () => {
    expect((await assumptionsRoute.PUT(put("404", { assumptions: {} }), params("404"))).status).toBe(404);
  });

  it("requires the bearer token when API_TOKEN is set", async () => {
    vi.stubEnv("API_TOKEN", "secret");
    expect((await assumptionsRoute.PUT(put("7", { assumptions: {} }), params("7"))).status).toBe(401);
    expect((await assumptionsRoute.PUT(put("7", { assumptions: {} }, { authorization: "Bearer wrong" }), params("7"))).status).toBe(401);
    expect((await assumptionsRoute.PUT(put("7", { assumptions: {} }, { authorization: "Bearer secret" }), params("7"))).status).toBe(200);
  });
});

describe("GET /api/buildings/export", () => {
  it("downloads the portfolio as CSV with one row per building", async () => {
    const response = await exportRoute.GET();
    expect(response.headers.get("content-type")).toMatch(/text\/csv/);
    expect(response.headers.get("content-disposition")).toMatch(/heatload-portfolio\.csv/);
    const lines = (await response.text()).trim().split("\r\n");
    expect(lines).toHaveLength(41);
    expect(lines[0].split(",").slice(0, 3)).toEqual(["id", "name", "city"]);
    expect(lines[0].split(",").at(-1)).toBe("source");
    expect(lines[1].split(",").at(-1)).toBe("sample");
    expect(lines[1]).toMatch(/^1,Office Frankfurt 1,Frankfurt,/);
  });
});

describe("/api/assumptions (portfolio-wide)", () => {
  const putPortfolio = (body: unknown, headers: Record<string, string> = {}) =>
    new Request(`${BASE}/assumptions`, { method: "PUT", body: JSON.stringify(body), headers: { "content-type": "application/json", ...headers } });
  const kpis = async (id: number) => ((await (await buildingsRoute.GET()).json()).buildings as { id: number; kpis: { heatPumpKw: number; wave: string } }[]).find((b) => b.id === id)?.kpis;

  afterEach(async () => {
    await portfolioAssumptionsRoute.PUT(putPortfolio({ assumptions: {} }));
  });

  it("returns the defaults when nothing is overridden", async () => {
    const body = await (await portfolioAssumptionsRoute.GET()).json();
    expect(body.overrides).toEqual({});
    expect(body.assumptions.bivalencePointC).toBe(-5);
  });

  it("applies a portfolio override to every building, and a building override still wins", async () => {
    const before = await kpis(10);
    expect((await portfolioAssumptionsRoute.PUT(putPortfolio({ assumptions: { bivalencePointC: 2 } }))).status).toBe(200);
    expect((await kpis(10))?.heatPumpKw).toBeLessThan(before?.heatPumpKw ?? 0);
    await assumptionsRoute.PUT(put("10", { assumptions: { bivalencePointC: -5 } }), params("10"));
    expect((await kpis(10))?.heatPumpKw).toBeCloseTo(before?.heatPumpKw ?? 0, 6);
    await assumptionsRoute.PUT(put("10", { assumptions: {} }), params("10"));
  });

  it("changes the rollout waves when the thresholds change", async () => {
    expect((await kpis(1))?.wave).toBe("welle2");
    await portfolioAssumptionsRoute.PUT(putPortfolio({ assumptions: { wave1MinCo2Reduction: 0.05 } }));
    expect((await kpis(1))?.wave).toBe("welle1");
  });

  it("answers 400 with field paths and 401 without the token", async () => {
    const bad = await portfolioAssumptionsRoute.PUT(putPortfolio({ assumptions: { wave1MinJaz: 99 } }));
    expect(bad.status).toBe(400);
    expect((await bad.json()).issues[0].path).toBe("assumptions.wave1MinJaz");
    vi.stubEnv("API_TOKEN", "secret");
    expect((await portfolioAssumptionsRoute.PUT(putPortfolio({ assumptions: {} }))).status).toBe(401);
    vi.stubEnv("API_TOKEN", "");
  });
});

describe("GET /api/validation", () => {
  it("returns the three references with deviation and status", async () => {
    const body = await (await validationRoute.GET()).json();
    expect(body.references).toHaveLength(3);
    for (const r of body.references) {
      expect(r.ok).toBe(Math.abs(r.deviation) <= r.tolerance);
      expect(r.source.url).toMatch(/^https:\/\//);
    }
  });
});

describe("POST /api/buildings/:id/send-to-irr-checker (Project 1 contract, stub server)", () => {
  let stub: Stub;
  afterEach(async () => {
    await stub?.close();
  });

  it("creates a scenario with the mapped sizing over Project 1 defaults and returns its URL", async () => {
    stub = await startIrrStub({ defaults: true });
    irrUrl = stub.url;
    const response = await sendRoute.POST(post("4"), params("4"));
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.url).toBe(`${stub.url}/scenarios/11111111-2222-3333-4444-555555555555`);
    expect(body.defaultsSource).toBe("endpoint");
    const sent = stub.received[0];
    expect(sent.name).toBe("Office Frankfurt 4 – sized by Heatload Yield Modeller");
    expect(sent.input.gasPrice).toBe(9.9);
    expect(sent.input.seasonalCop).toBe(body.sizing.seasonalCop);
    expect(sent.input.heatPumpKw).toBe(body.sizing.heatPumpKw);
  });

  it("falls back to the bundled defaults while Project 1 has no /api/defaults", async () => {
    stub = await startIrrStub({ defaults: false });
    irrUrl = stub.url;
    const body = await (await sendRoute.POST(post("4"), params("4"))).json();
    expect(body.defaultsSource).toBe("snapshot");
    expect(stub.received[0].input.model).toBe("contracting");
  });

  it("forwards Project 1's 400 issues", async () => {
    stub = await startIrrStub({ rejectWith: [{ path: "pvKwp", message: "Too big" }] });
    irrUrl = stub.url;
    const response = await sendRoute.POST(post("4"), params("4"));
    expect(response.status).toBe(400);
    expect((await response.json()).issues).toEqual([{ path: "pvKwp", message: "Too big" }]);
  });

  it("sends the configured bearer token to Project 1", async () => {
    stub = await startIrrStub({ token: "p1-token" });
    irrUrl = stub.url;
    vi.stubEnv("IRR_CHECKER_API_TOKEN", "p1-token");
    expect((await sendRoute.POST(post("4"), params("4"))).status).toBe(201);
    expect(stub.received[0].authorization).toBe("Bearer p1-token");
  });

  it("answers 502 when Project 1 is unreachable", async () => {
    irrUrl = await unusedUrl();
    const response = await sendRoute.POST(post("4"), params("4"));
    expect(response.status).toBe(502);
    expect((await response.json()).error).toMatch(/not reachable/);
  });
});

describe("own buildings: POST /api/buildings and DELETE /api/buildings/:id", () => {
  const create = (body: unknown, headers: Record<string, string> = {}) =>
    new Request(`${BASE}/buildings`, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { "content-type": "application/json", ...headers } });
  const remove = (id: string, headers: Record<string, string> = {}) => new Request(`${BASE}/buildings/${id}`, { method: "DELETE", headers });
  const INPUT = { name: "API Office Stuttgart", cityId: 6, constructionBand: "2002_2015", bgfM2: 3000, floors: 3, uWindow: 1.1 };
  let id = "";

  it("creates a building, filling the fields that were left out", async () => {
    const response = await buildingsRoute.POST(create(INPUT));
    expect(response.status).toBe(201);
    const { building } = await response.json();
    id = String(building.id);
    expect(response.headers.get("location")).toBe(`/api/buildings/${id}`);
    expect(building).toMatchObject({ name: "API Office Stuttgart", custom: true, roofAreaM2: 1000, designSupplyTempC: 58, uValues: { wall: 0.4, roof: 0.2, window: 1.1, floor: 0.5 } });
    expect(building.city.name).toBe("Stuttgart");
  });

  it("lists, simulates and exports the new building next to the 40 samples", async () => {
    const { buildings } = await (await buildingsRoute.GET()).json();
    expect(buildings).toHaveLength(41);
    expect(buildings.filter((b: { custom: boolean }) => b.custom).map((b: { name: string }) => b.name)).toEqual(["API Office Stuttgart"]);
    const simulation = await (await simulationRoute.GET(new Request(`${BASE}/buildings/${id}/simulation`), params(id))).json();
    expect(simulation.annual.jaz).toBeGreaterThan(2.5);
    const lines = (await (await exportRoute.GET()).text()).trim().split("\r\n");
    expect(lines).toHaveLength(42);
    expect(lines.at(-1)).toMatch(/^\d+,API Office Stuttgart,Stuttgart,.*,own$/);
  });

  it("answers 400 with field paths for invalid input and a body that is not JSON", async () => {
    const duplicate = await buildingsRoute.POST(create(INPUT));
    expect(duplicate.status).toBe(400);
    expect((await duplicate.json()).issues).toEqual([{ path: "name", message: "A building with this name already exists" }]);
    const invalid = await buildingsRoute.POST(create({ ...INPUT, name: "Other", floors: 0, roofAreaM2: -1, nonsense: 1 }));
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).issues.map((i: { path: string }) => i.path).sort()).toEqual(["", "floors", "roofAreaM2"]);
    expect((await buildingsRoute.POST(create("not json"))).status).toBe(400);
  });

  it("requires the bearer token when API_TOKEN is set", async () => {
    vi.stubEnv("API_TOKEN", "secret-token");
    expect((await buildingsRoute.POST(create({ ...INPUT, name: "Guarded" }))).status).toBe(401);
    expect((await buildingRoute.DELETE(remove(id), params(id))).status).toBe(401);
    expect((await buildingRoute.DELETE(remove(id, { authorization: "Bearer wrong" }), params(id))).status).toBe(401);
  });

  it("refuses to delete a sample building and answers 404 for an unknown one", async () => {
    const sample = await buildingRoute.DELETE(remove("1"), params("1"));
    expect(sample.status).toBe(403);
    expect((await sample.json()).error).toBe("Sample buildings cannot be deleted");
    expect((await buildingRoute.DELETE(remove("4040"), params("4040"))).status).toBe(404);
    expect((await buildingRoute.DELETE(remove("x"), params("x"))).status).toBe(404);
  });

  it("deletes the building and leaves the 40 samples", async () => {
    const response = await buildingRoute.DELETE(remove(id), params(id));
    expect(response.status).toBe(204);
    expect((await buildingRoute.GET(new Request(`${BASE}/buildings/${id}`), params(id))).status).toBe(404);
    expect((await (await buildingsRoute.GET()).json()).buildings).toHaveLength(40);
  });
});
