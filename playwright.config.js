import { defineConfig, devices } from "@playwright/test";

const PORT = "4173";
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  use: { ...devices["Desktop Chrome"], baseURL: BASE_URL },
  webServer: {
    command: "npm start",
    env: { PORT, BLOOP_STORE: "local", TURN_ZERO_OVERAGE_APPROVED: "false" },
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: false,
  },
});
