import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { IRR_DEFAULTS_SNAPSHOT } from "@/server/irrDefaultsSnapshot";

export interface StubOptions {
  /** Serve GET /api/defaults (Project 1 does not have it yet). */
  defaults?: boolean;
  /** Answer POST /api/scenarios with 400 and these issues. */
  rejectWith?: { path: string; message: string }[];
  /** Require this bearer token on POST. */
  token?: string;
}

export interface Stub {
  url: string;
  received: { name: string; description: string; input: Record<string, unknown>; authorization?: string }[];
  close: () => Promise<void>;
}

async function body(req: IncomingMessage): Promise<string> {
  let data = "";
  for await (const chunk of req) data += chunk;
  return data;
}

/** Minimal stand-in for Project 1's two endpoints of the contract (build brief section 10). */
export async function startIrrStub(options: StubOptions = {}): Promise<Stub> {
  const received: Stub["received"] = [];
  const server: Server = createServer(async (req, res) => {
    const send = (status: number, json: unknown) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(json));
    };
    if (req.method === "GET" && req.url === "/api/defaults") {
      return options.defaults ? send(200, { input: { ...IRR_DEFAULTS_SNAPSHOT, gasPrice: 9.9 } }) : send(404, { error: "Not found" });
    }
    if (req.method === "POST" && req.url === "/api/scenarios") {
      if (options.token && req.headers.authorization !== `Bearer ${options.token}`) return send(401, { error: "Missing or invalid API token" });
      const parsed = JSON.parse(await body(req));
      received.push({ ...parsed, authorization: req.headers.authorization });
      if (options.rejectWith) return send(400, { error: "Validation failed", issues: options.rejectWith });
      return send(201, { scenario: { id: "11111111-2222-3333-4444-555555555555", name: parsed.name } });
    }
    send(404, { error: "Not found" });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, received, close: () => new Promise((resolve) => server.close(() => resolve())) };
}

/** A URL nothing listens on, for "connection refused". */
export async function unusedUrl(): Promise<string> {
  const stub = await startIrrStub();
  await stub.close();
  return stub.url;
}
