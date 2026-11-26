import { defineConfig, devices } from "@playwright/test";

const origin = process.env.BETTER_AUTH_URL ?? "http://127.0.0.1:3000";
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: origin, trace: "retain-on-failure", ...devices["Desktop Chrome"],
    launchOptions: { executablePath: process.env.PLAYWRIGHT_BROWSER_PATH } },
  webServer: process.env.PLAYWRIGHT_EXISTING_SERVER ? undefined : {
    command: "npm run dev", url: origin, reuseExistingServer: true, timeout: 90_000,
  },
});
