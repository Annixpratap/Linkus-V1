// Offline, same-cluster recovery rehearsal for isolated fixtures only.
import "dotenv/config";
import { Client } from "pg";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";

const url = new URL(process.env.DATABASE_URL);
if (
  !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
  url.search ||
  process.env.NODE_ENV === "production"
)
  throw Error("Use a plain local development URL.");
function client(database) {
  const target = new URL(url);
  target.pathname = "/" + database;
  return new Client({
    connectionString: target.href,
    options: "-c timezone=UTC",
  });
}
const source = "linkus_test";
const suffix = randomBytes(10).toString("hex");
const snapshot = "linkus_snapshot_" + suffix;
const recovered = "linkus_restore_" + suffix;
const control = client("postgres");
const created = [];
async function fingerprint(name) {
  const c = client(name);
  await c.connect();
  try {
    const tables = await c.query(
      "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename",
    );
    assert(tables.rows.some((row) => row.tablename === "Attempt"));
    const rows = {};
    for (const { tablename } of tables.rows) {
      assert.match(tablename, /^[a-zA-Z_]+$/);
      const counts =
        await c.query(`SELECT count(*)::int AS n, md5(string_agg(hash, '' ORDER BY hash)) AS fingerprint
        FROM (SELECT md5(to_jsonb(t)::text) AS hash FROM public."${tablename}" t) s`);
      rows[tablename] = counts.rows[0];
    }
    assert(rows.Result.n > 0);
    const triggers = await c.query(
      "SELECT count(*)::int AS n FROM pg_trigger WHERE NOT tgisinternal AND tgenabled='O'",
    );
    assert(triggers.rows[0].n > 0);
    return { rows, triggers: triggers.rows[0].n };
  } finally {
    await c.end();
  }
}
await control.connect();
try {
  const start = performance.now();
  const before = await fingerprint(source);
  for (const [name, template] of [
    [snapshot, source],
    [recovered, snapshot],
  ]) {
    await control.query(`CREATE DATABASE "${name}" TEMPLATE "${template}"`);
    created.push(name);
  }
  const after = await fingerprint(recovered);
  assert.deepEqual(after, before);
  console.log("Local snapshot restored", {
    tables: Object.keys(after.rows).length,
    triggers: after.triggers,
    ms: Math.round(performance.now() - start),
  });
} finally {
  try {
    for (const name of created.reverse()) {
      assert([snapshot, recovered].includes(name));
      await control.query(`DROP DATABASE "${name}"`);
    }
  } finally {
    await control.end();
  }
}
