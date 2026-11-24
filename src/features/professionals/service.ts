import { db } from "@/lib/db";
import { actor } from "@/features/identity/service";
import { z } from "zod";
export async function professionalDashboard(userId: string) {
  await actor(userId);
  return db.interviewerApplication.findMany({
    where: { userId },
    include: { domain: true },
    orderBy: { createdAt: "desc" },
  });
}
export async function applyInterviewer(userId: string, input: unknown) {
  await actor(userId);
  const data = z
    .object({
      domainId: z.string(),
      years: z.number().int().min(0).max(60),
      profileUrl: z
        .url()
        .refine((v) => v.startsWith("https://"), "Use an HTTPS profile"),
      references: z.string().trim().min(10).max(3000),
    })
    .parse(input);
  await db.$transaction(async (tx) => {
    const application = await tx.interviewerApplication.create({
      data: { userId, ...data },
    });
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "INTERVIEWER_APPLIED",
        targetId: application.id,
        detail: data.domainId,
      },
    });
  });
}
