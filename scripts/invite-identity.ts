import "dotenv/config";
import { parseArgs } from "node:util";
import { provisionIdentity } from "../src/features/identity/provisioning";
import { db } from "../src/lib/db";

try {
  const { values } = parseArgs({
    options: {
      email: { type: "string" },
      name: { type: "string" },
      "github-id": { type: "string" },
      "clerk-user-id": { type: "string" },
      "actor-id": { type: "string" },
      "bootstrap-admin": { type: "boolean", default: false },
    },
  });
  const result = await provisionIdentity({
    email: values.email,
    name: values.name,
    githubId: values["github-id"],
    clerkUserId: values["clerk-user-id"],
    actorId: values["actor-id"],
    bootstrapAdmin: values["bootstrap-admin"],
  });
  console.log(`Provisioned identity ${result.id}`);
} catch {
  console.error(
    "Provisioning failed. Check input, administrator authorization, and existing identities. No automatic identity linking is performed.",
  );
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
