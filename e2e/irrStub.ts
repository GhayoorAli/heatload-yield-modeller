import { createServer, type Server } from "node:http";

/** Stand-in for Project 1: no /api/defaults yet (404), POST /api/scenarios → 201. */
export async function startStub(port: number): Promise<{ close: () => Promise<void> }> {
  const server: Server = createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    if (req.method === "POST" && req.url === "/api/scenarios") {
      req.resume();
      req.on("end", () => {
        res.writeHead(201);
        res.end(JSON.stringify({ scenario: { id: "e2e00000-0000-0000-0000-000000000001" } }));
      });
      return;
    }
    res.writeHead(404);
    res.end(JSON.stringify({ error: "Not found" }));
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  return { close: () => new Promise((resolve) => server.close(() => resolve())) };
}
