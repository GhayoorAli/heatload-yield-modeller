import { expect, test } from "@playwright/test";
import { IRR_STUB_PORT } from "../playwright.config";
import { startStub } from "./irrStub";

const visible = { visible: true } as const;

test.describe("portfolio", () => {
  test("shows 40 buildings with KPI tiles", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Portfolio" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Average JAZ" })).toBeVisible();
    await expect(page.getByText("40 of 40 buildings")).toBeVisible();
    await expect(page.getByRole("rowheader").filter(visible)).toHaveCount(40);
  });

  test("filters by city and construction period", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("City").selectOption("Hamburg");
    await expect(page.getByText("5 of 40 buildings")).toBeVisible();
    await page.getByLabel("Construction period").selectOption("before_1978");
    await expect(page.getByText("1 of 40 buildings")).toBeVisible();
    await expect(page.getByRole("link", { name: "Office Hamburg 3" })).toBeVisible();
  });

  test("compares two selected buildings", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("checkbox", { name: "Select Office Berlin 1 for comparison" }).check();
    await page.getByRole("checkbox", { name: "Select Office Köln 2 for comparison" }).check();
    await page.getByRole("link", { name: "Compare (2)" }).click();
    await expect(page).toHaveURL(/\/compare\?ids=/);
    await expect(page.getByRole("columnheader", { name: /Office Berlin 1/ })).toBeVisible();
    await expect(page.getByRole("rowheader", { name: "JAZ" })).toBeVisible();
  });
});

test.describe("portfolio tools", () => {
  test("exports the portfolio as CSV", async ({ page, request }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Export CSV" })).toHaveAttribute("href", "/api/buildings/export");
    const response = await request.get("/api/buildings/export");
    expect(response.headers()["content-type"]).toContain("text/csv");
    expect((await response.text()).trim().split("\r\n")).toHaveLength(41);
  });

  test("portfolio settings change the rollout waves for every building", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Rollout waves: Welle 1 0 · Welle 2 40 · Prüfen 0")).toBeVisible();
    await page.getByText("Portfolio settings: sizing rule and wave thresholds").click();
    await page.getByLabel("Welle 1: minimum CO₂ reduction").fill("5");
    await page.getByRole("button", { name: "Save portfolio settings" }).click();
    await expect(page.getByText("Rollout waves: Welle 1 40 · Welle 2 0 · Prüfen 0")).toBeVisible();
    await page.getByText("Portfolio settings: sizing rule and wave thresholds").click();
    await page.getByRole("button", { name: "Reset to defaults" }).click();
    await expect(page.getByText("Rollout waves: Welle 1 0 · Welle 2 40 · Prüfen 0")).toBeVisible();
  });
});

test.describe("navigation", () => {
  test("moves between the portfolio and building pages repeatedly without a page error", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");
    const names = ["Office Berlin 1", "Office Berlin 4", "Office Berlin 1", "Office Frankfurt 1", "Office Berlin 1", "Office Köln 2"];
    for (let i = 0; i < 18; i++) {
      const name = names[i % names.length];
      const link = page.getByRole("link", { name, exact: true }).filter(visible);
      await link.hover();
      await link.click();
      await expect(page.getByRole("heading", { name, level: 1 }).filter(visible)).toBeVisible();
      await expect(page.getByRole("group", { name: "Jahresarbeitszahl (JAZ)" }).filter(visible)).toBeVisible();
      // Alternate between the browser's back button and the link.
      if (i % 3 === 0) await page.goBack();
      else await page.getByRole("link", { name: "← Portfolio" }).filter(visible).click();
      await expect(page.getByText("40 of 40 buildings").filter(visible)).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
});

test.describe("own buildings", () => {
  test("adds a building with typical values, shows it everywhere and deletes it again", async ({ page, request }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Add building" }).click();
    await expect(page.getByRole("heading", { name: "Add building" })).toBeVisible();

    // Submitting the empty form marks the required fields instead of sending anything.
    await page.getByRole("button", { name: "Add building" }).click();
    await expect(page.getByText("Enter a name")).toBeVisible();
    await expect(page.getByText("Please correct the marked fields.")).toBeVisible();

    const form = page.locator("form").filter({ hasText: "Basics" });
    await form.getByLabel(/^Name/).fill("E2E Office Hannover");
    await form.getByLabel(/^City/).selectOption({ label: "Hannover" });
    await form.getByLabel(/^Construction period/).selectOption("before_1978");
    await page.getByLabel(/^Gross floor area/).fill("6000");
    await page.getByLabel(/^Floors/).fill("4");
    // Typical values of the period appear and stay editable.
    await expect(page.getByLabel(/^Roof area/)).toHaveValue("1500");
    await expect(page.getByLabel(/^U-value window/)).toHaveValue("4.3");
    await page.getByLabel(/^Roof area/).fill("9000");
    await expect(page.getByText(/Roof area cannot exceed the footprint of 1500 m²/)).toBeVisible();
    await page.getByRole("button", { name: "Reset to typical values" }).click();
    await expect(page.getByLabel(/^Roof area/)).toHaveValue("1500");
    await page.getByLabel(/^U-value window/).fill("1.3");
    await page.getByRole("button", { name: "Add building" }).click();

    await expect(page.getByRole("heading", { name: "E2E Office Hannover" })).toBeVisible();
    await expect(page).toHaveURL(/\/buildings\/\d+$/);
    await expect(page.getByText("Own building")).toBeVisible();
    await expect(page.getByText("1 / 1.3 / 1.3 / 1.2 W/m²K")).toBeVisible();
    await expect(page.getByRole("group", { name: "Jahresarbeitszahl (JAZ)" })).toBeVisible();
    const url = page.url();

    await page.goto("/");
    await expect(page.getByText("41 of 41 buildings")).toBeVisible();
    await expect(page.getByRole("rowheader", { name: /E2E Office Hannover/ })).toContainText("Own");
    expect((await (await request.get("/api/buildings/export")).text()).trim().split("\r\n").at(-1)).toMatch(/E2E Office Hannover,Hannover,.*,own$/);

    await page.goto(url);
    await page.getByRole("button", { name: "Delete building" }).click();
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Delete building" }).click();
    await page.getByRole("button", { name: "Yes, delete" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText("40 of 40 buildings")).toBeVisible();
    expect((await request.get(`/api/buildings/${url.split("/").at(-1)}`)).status()).toBe(404);
  });

  test("offers no delete button on a sample building", async ({ page }) => {
    await page.goto("/buildings/4");
    await expect(page.getByRole("heading", { name: "Office Frankfurt 4" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete building" })).toHaveCount(0);
  });
});

test.describe("building page", () => {
  test("shows plausibility findings and applies the suggested bivalence point", async ({ page }) => {
    await page.goto("/buildings/4");
    await expect(page.getByRole("heading", { name: "Plausibility check" })).toBeVisible();
    await expect(page.getByText(/Design supply temperature 70 °C is above/)).toBeVisible();
    await expect(page.locator("figure").filter({ hasText: "Sizing trade-off" }).locator("svg").first()).toBeVisible();
    const heatPump = page.getByRole("group", { name: "Heat pump (thermal, A7)" });
    const before = await heatPump.textContent();
    await page.getByRole("button", { name: /^Use -?\d+ °C$/ }).click();
    await expect(heatPump).not.toHaveText(before ?? "");
  });

  test("renders the charts", async ({ page }) => {
    await page.goto("/buildings/4");
    await expect(page.getByRole("heading", { name: "Office Frankfurt 4" })).toBeVisible();
    for (const caption of ["Load duration curve", "Heating curve and COP", "Carpet plot", "Typical winter week", "Monthly heat supply"]) {
      await expect(page.locator("figure").filter({ hasText: caption }).locator("svg, canvas").first()).toBeVisible();
    }
  });

  test("re-simulates when an assumption changes", async ({ page }) => {
    await page.goto("/buildings/4");
    const heatPump = page.getByRole("group", { name: "Heat pump (thermal, A7)" });
    const before = await heatPump.textContent();
    await page.getByLabel("Bivalence point θ_biv").fill("0");
    await expect(heatPump).not.toHaveText(before ?? "");
    await expect(heatPump).toContainText("Bivalence point 0.0 °C");
  });

  test("sends the building to the IRR Checker and shows the link", async ({ page }) => {
    const stub = await startStub(IRR_STUB_PORT);
    try {
      await page.goto("/buildings/4");
      await page.getByRole("button", { name: "Send to IRR Checker" }).click();
      await expect(page.getByRole("link", { name: "Open in IRR Checker" })).toHaveAttribute("href", `http://127.0.0.1:${IRR_STUB_PORT}/scenarios/e2e00000-0000-0000-0000-000000000001`);
    } finally {
      await stub.close();
    }
  });

  test("shows a clear error when the IRR Checker is down", async ({ page }) => {
    await page.goto("/buildings/4");
    await page.getByRole("button", { name: "Send to IRR Checker" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "IRR Checker" })).toContainText("not reachable");
  });
});

test.describe("validation", () => {
  test("lists the three references with source links and status", async ({ page }) => {
    await page.goto("/validation");
    await expect(page.getByRole("rowheader", { name: /RB1/ })).toBeVisible();
    await expect(page.getByRole("rowheader", { name: /RB2/ })).toBeVisible();
    await expect(page.getByRole("rowheader", { name: /RB3/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Source:/ })).toHaveCount(3);
    await expect(page.getByText("3 of 3 within tolerance")).toBeVisible();
    await page.getByRole("button", { name: "Run and store validation" }).click();
    await expect(page.getByText("Never stored")).toHaveCount(0);
  });
});

test("methodology lists every formula", async ({ page }) => {
  await page.goto("/methodology");
  await expect(page.getByRole("rowheader", { name: "Jahresarbeitszahl (JAZ)" })).toBeVisible();
  await expect(page.getByRole("rowheader", { name: "Design heat load Φ_HL" })).toBeVisible();
});
