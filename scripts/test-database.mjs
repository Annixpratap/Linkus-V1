import "dotenv/config";
import { randomBytes } from "node:crypto";
import { Client } from "pg";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
const require = createRequire(import.meta.url);
const mode = process.argv[2];
if (!["unit", "browser"].includes(mode)) throw new Error("Use unit or browser");
const base = new URL(process.env.DATABASE_URL);
if (
  !["127.0.0.1", "localhost", "[::1]"].includes(base.hostname) ||
  process.env.NODE_ENV === "production"
)
  throw new Error("Test runner requires a local development PostgreSQL server");
const database = mode === "unit" ? "linkus_test" : "linkus_e2e";
const client = new Client({ connectionString: base.toString() });
await client.connect();
try {
  if (
    !(
      await client.query("SELECT 1 FROM pg_database WHERE datname=$1", [
        database,
      ])
    ).rowCount
  )
    await client.query(`CREATE DATABASE ${database}`);
} finally {
  await client.end();
}
base.pathname = `/${database}`;
const env = {
  ...process.env,
  DATABASE_URL: base.toString(),
  AUTH_SECRET: randomBytes(32).toString("hex"),
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "",
  CLERK_SECRET_KEY: "",
  DEMO_AUTH: "true",
  LINKUS_PRACTICE_MODEL: process.env.LINKUS_SEMANTIC_TEST==="1" && mode==="browser" ? "local-minilm" : "",
  NODE_ENV: "test",
  AUTH_URL: mode === "browser" ? "http://127.0.0.1:3100" : process.env.AUTH_URL,
};
const cli = (pkg, file) =>
  path.join(path.dirname(require.resolve(`${pkg}/package.json`)), file);
async function run(file, args) {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [file, ...args], {
      env,
      stdio: "inherit",
      windowsHide: true,
    });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`${path.basename(file)} exited ${code}`)),
    );
  });
}
console.log(`Using isolated database: ${database}`);
await run(cli("prisma", "build/index.js"), ["migrate", "deploy"]);
await run(cli("tsx", "dist/cli.mjs"), ["prisma/seed.ts"]);
await run(
  mode === "unit"
    ? cli("vitest", "vitest.mjs")
    : cli("@playwright/test", "cli.js"),
  mode === "unit" ? ["run"] : ["test", ...process.argv.slice(3)],
);
