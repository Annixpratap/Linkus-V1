import path from "node:path";

export function privateResumeDirectory(databaseUrl = process.env.DATABASE_URL) {
  const database = new URL(databaseUrl ?? "").pathname;
  const suffix =
    database === "/linkus_test"
      ? "-test"
      : database === "/linkus_e2e"
        ? "-e2e"
        : "";
  return path.resolve(process.cwd(), ".local", "private-resumes" + suffix);
}
