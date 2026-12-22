import { randomUUID } from "node:crypto";
import {
  mkdtemp,
  mkdir,
  readdir,
  rmdir,
  unlink,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { privateResumeDirectory } from "../src/features/candidate-profile/storage";
import {
  resumeCounts,
  retentionPreview,
} from "../src/features/privacy/retention-preview";

it("keeps test storage separate and returns counts only for the isolated database", async () => {
  const directories = ["linkus", "linkus_test", "linkus_e2e"].map((name) =>
    privateResumeDirectory("postgresql://localhost/" + name),
  );
  expect(new Set(directories).size).toBe(3);
  expect(privateResumeDirectory()).toBe(directories[1]);
  const preview = await retentionPreview();
  expect(Object.keys(preview).sort()).toEqual(["resumes", "thresholds"]);
  for (const value of [
    ...Object.values(preview.thresholds),
    ...Object.values(preview.resumes),
  ])
    expect(Number.isSafeInteger(value) && value >= 0).toBe(true);
});

it("counts discrepancies without returning keys, following subdirectories or changing files", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "linkus-preview-"));
  const matched = randomUUID();
  const absent = randomUUID();
  const files = [
    matched + ".pdf",
    randomUUID() + ".pdf",
    absent + ".pdf.tmp",
    "unrecognized",
  ];
  const nested = path.join(root, absent + ".pdf");
  try {
    await mkdir(nested);
    for (const name of files)
      await writeFile(path.join(root, name), "synthetic");
    expect(await resumeCounts(root, [matched, absent, "../invalid"])).toEqual({
      matched: 1,
      missing: 1,
      invalidReferences: 1,
      temporary: 1,
      unlinked: 1,
      unexpected: 2,
    });
    expect((await readdir(root)).sort()).toEqual(
      [...files, path.basename(nested)].sort(),
    );
    expect(
      (await resumeCounts(path.join(root, "absent"), [absent])).missing,
    ).toBe(1);
  } finally {
    for (const name of files) await unlink(path.join(root, name));
    await rmdir(nested);
    await rmdir(root);
  }
});
