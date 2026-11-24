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
