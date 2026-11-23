import { z } from "zod";
import { ValidationError, UpstreamError } from "./errors";
import { IRR_DEFAULTS_SNAPSHOT } from "./irrDefaultsSnapshot";

/**
 * HTTP client for Project 1 (Retrofit IRR Checker). Contract (build brief section 10):
 *   GET  {base}/api/defaults   → { input: ScenarioInput }
 *   POST {base}/api/scenarios  { name, description, input } → 201 { scenario: { id } } | 400 { issues }
 */

export interface IrrCheckerConfig {
  baseUrl: string;
  token?: string;
  fetch?: typeof fetch;
}

export type DefaultsSource = "endpoint" | "snapshot";

const defaultsResponseSchema = z.object({ input: z.record(z.string(), z.unknown()) });
const createdResponseSchema = z.object({ scenario: z.object({ id: z.string().min(1) }).loose() });
const issuesResponseSchema = z.object({ issues: z.array(z.object({ path: z.string(), message: z.string() })) });

export function irrConfigFromEnv(): IrrCheckerConfig {
  return { baseUrl: process.env.IRR_CHECKER_URL || "http://localhost:3000", token: process.env.IRR_CHECKER_API_TOKEN || undefined };
}

export function createIrrCheckerClient(config: IrrCheckerConfig) {
  const base = config.baseUrl.replace(/\/+$/, "");
  const doFetch = config.fetch ?? fetch;

  async function call(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    if (config.token) headers.set("authorization", `Bearer ${config.token}`);
    try {
      return await doFetch(`${base}${path}`, { ...init, headers, signal: AbortSignal.timeout(10_000) });
    } catch {
      throw new UpstreamError(`Retrofit IRR Checker is not reachable at ${base}`);
    }
  }

  return {
    scenarioUrl(id: string): string {
      return `${base}/scenarios/${id}`;
    },

    /** Project 1 defaults; falls back to the bundled snapshot while the endpoint does not exist (404). */
    async getDefaults(): Promise<{ input: Record<string, unknown>; source: DefaultsSource }> {
      const response = await call("/api/defaults");
      if (response.status === 404) return { input: { ...IRR_DEFAULTS_SNAPSHOT }, source: "snapshot" };
      if (!response.ok) throw new UpstreamError(`Retrofit IRR Checker answered ${response.status} for /api/defaults`);
      const parsed = defaultsResponseSchema.safeParse(await response.json().catch(() => null));
      if (!parsed.success) throw new UpstreamError("Retrofit IRR Checker returned unexpected defaults");
      return { input: parsed.data.input, source: "endpoint" };
    },

    async createScenario(body: { name: string; description: string; input: Record<string, unknown> }): Promise<{ id: string }> {
      const response = await call("/api/scenarios", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const json: unknown = await response.json().catch(() => null);
      if (response.status === 400) {
        const issues = issuesResponseSchema.safeParse(json);
        throw new ValidationError(issues.success ? issues.data.issues : [{ path: "", message: "Retrofit IRR Checker rejected the scenario" }]);
      }
      if (response.status === 401) throw new UpstreamError("Retrofit IRR Checker rejected the API token (IRR_CHECKER_API_TOKEN)");
      if (response.status !== 201) throw new UpstreamError(`Retrofit IRR Checker answered ${response.status} when creating a scenario`);
      const created = createdResponseSchema.safeParse(json);
      if (!created.success) throw new UpstreamError("Retrofit IRR Checker returned an unexpected response");
      return { id: created.data.scenario.id };
    },
  };
}

export type IrrCheckerClient = ReturnType<typeof createIrrCheckerClient>;
