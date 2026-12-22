import "dotenv/config";
import { defineConfig } from "@playwright/test";
const database = new URL(process.env.DATABASE_URL ?? "");
if (database.pathname !== "/linkus_e2e" ||
    !["127.0.0.1", "localhost", "[::1]"].includes(database.hostname) ||
    process.env.NODE_ENV === "production") {
  throw new Error("Use the test:e2e script with an isolated local database.");
}
const baseURL = "http://127.0.0.1:3100";
export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  use: { baseURL, trace: "retain-on-failure" },
  webServer: {
    command: "node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3100",
    env: { LINKUS_E2E_SERVER: "1" },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120000,
  },
});
