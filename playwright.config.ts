import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const PORT = 3201;
export const IRR_STUB_PORT = 3299;
const isCI = Boolean(process.env.CI);

/**
 * End-to-end tests run against a production build with a throwaway embedded database
 * (seeded first), so they never touch .data/ used by `pnpm dev`. Project 1 is replaced by
 * a stub the tests start on IRR_STUB_PORT. Stop `next dev` first: both builds share .next/.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      // Locally use the installed Google Chrome; CI installs Playwright's Chromium.
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, channel: isCI ? undefined : "chrome" },
    },
  ],
  webServer: {
    command: `pnpm db:seed && pnpm build && pnpm start --port ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    timeout: 300_000,
    reuseExistingServer: false,
    env: {
      PGLITE_DATA_DIR: path.join(os.tmpdir(), `heatload-e2e-${process.pid}`),
      DATABASE_URL: "",
      API_TOKEN: "",
      IRR_CHECKER_URL: `http://127.0.0.1:${IRR_STUB_PORT}`,
      IRR_CHECKER_API_TOKEN: "",
    },
  },
});
