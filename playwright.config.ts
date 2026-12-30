import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e", fullyParallel: false, workers: 1,
  use: { baseURL: process.env.ACCOUNTABLE_BASE_URL, channel: "chrome", headless: true },
  reporter: "list",
});
