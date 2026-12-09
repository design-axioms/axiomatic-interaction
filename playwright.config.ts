import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/browser",
  testMatch: "**/*.spec.ts",
  outputDir: ".local/playwright",
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: true,
  reporter: "list",
  expect: { toPass: { timeout: 5_000 } },
  use: {
    viewport: { width: 1280, height: 900 },
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
});
