// Schema metadata only. Never read user records, private files or application payloads.
import "dotenv/config";
import { Client } from "pg";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const url = new URL(process.env.DATABASE_URL);
if (
  process.env.NODE_ENV === "production" ||
  url.search ||
  !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
) {
  throw Error("Expected a plain local development URL.");
}
url.pathname = "/linkus_test";
const client = new Client({
  connectionString: url.href,
  options: "-c default_transaction_read_only=on -c statement_timeout=5000",
});
await client.connect();
try {
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const { rows: columns } = await client.query(`
    SELECT table_name AS relation,column_name AS field,data_type AS type,is_nullable AS optional
    FROM information_schema.columns
    WHERE table_schema='public' AND table_name <> '_prisma_migrations'
    ORDER BY table_name COLLATE "C",column_name COLLATE "C"`);
  const { rows: edges } = await client.query(`
    SELECT t.relname AS child,p.relname AS parent,c.conname AS name,
      pg_get_constraintdef(c.oid,true) AS definition
    FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid
    JOIN pg_class p ON p.oid=c.confrelid
    WHERE c.contype='f' AND t.relnamespace='public'::regnamespace
    ORDER BY t.relname COLLATE "C",c.conname COLLATE "C"`);
  const { rows: triggers } = await client.query(`
    SELECT t.relname AS relation,g.tgname AS name,g.tgenabled AS enabled,
      pg_get_triggerdef(g.oid,true) AS definition,
      md5(pg_get_functiondef(g.tgfoid)) AS body
    FROM pg_trigger g JOIN pg_class t ON t.oid=g.tgrelid
    WHERE NOT g.tgisinternal AND t.relnamespace='public'::regnamespace
    ORDER BY t.relname COLLATE "C",g.tgname COLLATE "C"`);
  await client.query("ROLLBACK");
  if (!edges.some((e) => e.parent === "User") || !triggers.length)
    throw Error("Run the isolated migration suite first.");
  const fingerprint = createHash("sha256")
    .update(JSON.stringify({ columns, edges, triggers }))
    .digest("hex");
  const direct = edges.filter((e) => e.parent === "User");
  const cascade = edges.filter((e) =>
    e.definition.includes("ON DELETE CASCADE"),
  );
  console.log({
    tables: new Set(columns.map((c) => c.relation)).size,
    columns: columns.length,
    foreignKeys: edges.length,
    userReferences: direct.length,
    triggers: triggers.length,
    cascade: cascade.map((e) => e.name),
    fingerprint,
  });
  if (process.argv.includes("--details")) {
    for (const { relation, field, type, optional } of columns)
      console.log(
        relation + "." + field,
        type,
        optional === "YES" ? "nullable" : "required",
      );
    for (const { child, definition } of edges) console.log(child, definition);
    for (const { enabled, definition } of triggers)
      console.log(enabled, definition);
  }
  if (process.argv.includes("--check")) {
    const inventory = await readFile(
      new URL("../docs/retention-inventory.md", import.meta.url),
      "utf8",
    );
    if (!inventory.includes("`" + fingerprint + "`"))
      throw Error(
        "Review the changed schema with --details and update the inventory.",
      );
  }
} finally {
  await client.end();
}
