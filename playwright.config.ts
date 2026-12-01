import { defineConfig, devices } from "@playwright/test"

const PORT = 3457

// API calls are mocked in the tests, so no GROQ_API_KEY is needed.
export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.e2e.ts", // keeps vitest (*.test.ts) and Playwright apart
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `pnpm build && pnpm start --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
