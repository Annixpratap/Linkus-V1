import { expect, test } from "vitest";
import { db } from "../src/lib/db";
import { AccessError } from "@/features/identity/service";
import { adminDashboard, recuseFromApplication, reviewApplication } from "../src/features/administration/service";

const user = (name: string, role: string) =>
  db.user.create({ data: { name, email: crypto.randomUUID() + "@example.test", roles: { create: { role } } } });

test("an administrator who steps aside cannot decide; another administrator can", async () => {
  if (new URL(process.env.DATABASE_URL!).pathname !== "/linkus_test")
    throw Error("Use isolated test database");
  const [conflicted, other, applicant] = await Promise.all([
    user("Synthetic conflicted admin", "ADMIN"), user("Synthetic other admin", "ADMIN"), user("Synthetic applicant", "CANDIDATE"),
  ]);
  const { id } = await db.interviewerApplication.create({
    data: { userId: applicant.id, domainId: "ml", years: 4, profileUrl: "https://example.test", references: "Synthetic reference" },
  });
  const reason = "Synthetic private reason: former colleague";

  await expect(recuseFromApplication(applicant.id, id, reason)).rejects.toBeInstanceOf(AccessError);
  await expect(recuseFromApplication(conflicted.id, id, "short")).rejects.toThrow();
  await expect(recuseFromApplication(conflicted.id, "missing", reason)).rejects.toBeInstanceOf(AccessError);
  // Repeated submissions record one recusal and one audit event.
  await Promise.all([recuseFromApplication(conflicted.id, id, reason), recuseFromApplication(conflicted.id, id, reason)]);
  expect(await db.applicationRecusal.count({ where: { applicationId: id } })).toBe(1);

  await expect(reviewApplication(conflicted.id, id, "APPROVED", "Synthetic decision")).rejects.toBeInstanceOf(AccessError);
  expect((await db.interviewerApplication.findUniqueOrThrow({ where: { id } })).status).toBe("PENDING");
  await reviewApplication(other.id, id, "APPROVED", "Synthetic decision");
  expect((await db.interviewerApplication.findUniqueOrThrow({ where: { id } })).status).toBe("APPROVED");

  // The private reason reaches neither the audit record nor the dashboard.
  const audits = await db.auditEvent.findMany({ where: { targetId: id }, orderBy: { createdAt: "asc" } });
  expect(audits.map((a) => a.action)).toEqual(["INTERVIEWER_REVIEW_RECUSED", "INTERVIEWER_APPROVED"]);
  const { applications } = await adminDashboard(other.id);
  expect(applications.find((a) => a.id === id)?.recusals).toEqual([
    { reviewerId: conflicted.id, reviewer: { name: conflicted.name } },
  ]);
  expect(JSON.stringify([audits, applications])).not.toContain(reason);
});
