import { defineConfig, devices } from "@playwright/test";
function milliseconds(name: string, fallback: number) {
  const value = Number(process.env[name] || fallback);
  if (!Number.isInteger(value) || value < 1000 || value > 600000) {
    throw new Error(`${name} must be an integer from 1000 to 600000`);
  }
  return value;
}
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: milliseconds("E2E_TIMEOUT_MS", 45000),
  expect: { timeout: milliseconds("E2E_EXPECT_TIMEOUT_MS", 10000) },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env["BASE_URL"] || "http://127.0.0.1:4200",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        channel: process.env["BROWSER_CHANNEL"] || "msedge",
      },
    },
  ],
});
