import { defineConfig } from "@playwright/test";
import { resolve } from "node:path";

// All paths/flags are injected by the Core Engine runner via WTEA_* env vars so
// the same config works for ad-hoc `playwright test` runs too.
const allureResults =
  process.env.WTEA_ALLURE_RESULTS ?? resolve(process.cwd(), "allure-results");
const pwJson =
  process.env.WTEA_PW_JSON ?? resolve(process.cwd(), ".wtea", "pw-results.json");
const testDir = process.env.WTEA_TEST_DIR ?? resolve(process.cwd(), "generated");
const headless = process.env.WTEA_HEADLESS !== "false";

export default defineConfig({
  testDir,
  // Per-case isolation: one worker, no shared state, failures never block peers.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ["line"],
    ["json", { outputFile: pwJson }],
    ["allure-playwright", { resultsDir: allureResults }],
  ],
  use: {
    baseURL: process.env.WTEA_BASE_URL,
    headless,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "retain-on-failure",
  },
});
