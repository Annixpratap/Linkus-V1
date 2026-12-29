import { resumeStorageWritable } from "@/features/candidate-profile/storage";
import { appOrigin } from "@/lib/app-config";
import { clerkConfigured } from "@/lib/clerk-config";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// For the host's health check. The response names no component; the log does.
export async function GET() {
  const checks: Record<string, boolean> = {
    database: await db.$queryRaw`SELECT 1`.then(() => true, () => false),
    resumeStorage: await resumeStorageWritable(),
  };
  if (process.env.NODE_ENV === "production") {
    checks.origin = Boolean(appOrigin());
    checks.signIn = clerkConfigured;
  }
  const failed = Object.keys(checks).filter((name) => !checks[name]);
  if (failed.length) console.error(JSON.stringify({ event: "health_check_failed", failed }));
  return Response.json(
    { status: failed.length ? "unavailable" : "ok" },
    { status: failed.length ? 503 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
