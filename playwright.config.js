import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  // The browser cases are heavy. One at a time avoids timeouts caused by load.
  workers: 1,
  use: { ...devices["Desktop Chrome"] },
});
