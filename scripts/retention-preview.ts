import "dotenv/config";
import { db } from "../src/lib/db";
import { retentionPreview } from "../src/features/privacy/retention-preview";

async function main() {
  try {
    console.log(JSON.stringify(await retentionPreview(), null, 2));
  } finally {
    await db.$disconnect();
  }
}

main().catch(() => {
  console.error(
    "Preview unavailable. Check the local development URL, migrations and private storage access.",
  );
  process.exitCode = 1;
});
