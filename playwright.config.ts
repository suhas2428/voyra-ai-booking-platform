import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 45_000,
  fullyParallel: true,
  workers: 4,
  reporter: "list",
  globalTeardown: "./tests/e2e/teardown.ts",
  use: { baseURL: `http://localhost:${PORT}`, screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /mobile/ },
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 } }, testMatch: /mobile/ },
  ],
  // Tests run against the production build. Run "npm run build" first.
  // The empty key keeps Voyra in Demo Mode, so tests never spend your Gemini quota.
  webServer: { command: `npx next start -p ${PORT}`, url: `http://localhost:${PORT}`, reuseExistingServer: !process.env.CI, env: { SITE_URL: `http://localhost:${PORT}`, GEMINI_API_KEY: "" } },
});
