import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import path from "node:path";
if (process.env.NODE_ENV === "production")
  throw new Error("Local development only");
const directory = path.resolve(".local/postgres");
const pg = new EmbeddedPostgres({
  databaseDir: directory,
  user: "linkus",
  password: "linkus_local_only",
  port: 5432,
  persistent: true,
  postgresFlags: ["-h", "127.0.0.1"],
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: () => {},
  onError: console.error,
});
if (!existsSync(path.join(directory, "PG_VERSION"))) await pg.initialise();
await pg.start();
const client = pg.getPgClient();
await client.connect();
if (
  !(await client.query("SELECT 1 FROM pg_database WHERE datname='linkus'"))
    .rowCount
)
  await client.query("CREATE DATABASE linkus");
await client.end();
console.log(
  "Local PostgreSQL listening on 127.0.0.1:5432. Press Ctrl+C to stop.",
);
let stopping = false;
const stop = async () => {
  if (stopping) return;
  stopping = true;
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 60000);
