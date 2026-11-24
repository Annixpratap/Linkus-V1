import { db } from "@/lib/db";
import { actor, requireRole, AccessError } from "@/features/identity/service";
import { z } from "zod";
export async function readResult(userId: string, id: string) {
  await actor(userId);
  const result = await db.result.findFirst({
    where: {
      id,
      published: true,
      OR: [
        { attempt: { userId } },
        {
          shares: {
            some: {
              revokedAt: null,
              organization: {
                active: true,
                memberships: { some: { userId, active: true } },
              },
            },
          },
        },
      ],
    },
    include: {
      attempt: {
        include: {
          user: { include: { profile: true } },
          version: { include: { assessment: { include: { domain: true } } } },
        },
      },
      shares: {
        where: {
          revokedAt: null,
          organization: {
            active: true,
            memberships: { some: { userId, active: true } },
          },
        },
      },
    },
  });
  if (!result) throw new AccessError();
  const owner = result.attempt.userId === userId;
  return {
    id: result.id,
    owner,
    displayName: owner
      ? (result.attempt.user.profile?.displayName ?? result.attempt.user.name)
      : result.shares[0].displayName,
    points: result.points,
    maxPoints: result.maxPoints,
    percentage: result.percentage,
    breakdown: result.breakdown,
    date: result.createdAt.toISOString(),
    domain: result.attempt.version.assessment.domain.name,
    level: result.attempt.version.assessment.level,
    version: result.attempt.version.number,
    type: "Single-answer quiz",
    title: result.attempt.version.assessment.title,
  };
}
export async function sharingOptions(userId: string, resultId: string) {
  await requireRole(userId, "CANDIDATE");
  if (
    !(await db.result.findFirst({
      where: { id: resultId, attempt: { userId } },
    }))
  )
    throw new AccessError();
  return db.organization.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    take: 100,
    select: {
      id: true,
      name: true,
      shares: {
        where: { resultId, revokedAt: null },
        select: { displayName: true },
      },
    },
  });
}
export async function setShare(
  userId: string,
  resultId: string,
  organizationId: string,
  grant: boolean,
  displayName: string,
) {
  await requireRole(userId, "CANDIDATE");
  const name = z.string().trim().min(2).max(100).parse(displayName);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Result" WHERE id = ${resultId} FOR UPDATE`;
    if (
      !(await tx.result.findFirst({
        where: { id: resultId, published: true, attempt: { userId } },
      })) ||
      !(await tx.organization.findFirst({
        where: { id: organizationId, active: true },
      }))
    )
      throw new AccessError();
    if (grant)
      await tx.resultShare.upsert({
        where: { resultId_organizationId: { resultId, organizationId } },
        create: { resultId, organizationId, displayName: name },
        update: { displayName: name, revokedAt: null, grantedAt: new Date() },
      });
    else
      await tx.resultShare.updateMany({
        where: { resultId, organizationId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: grant ? "SHARE_GRANTED" : "SHARE_REVOKED",
        targetId: resultId,
        detail: organizationId,
      },
    });
  });
}
export async function employerResults(userId: string, page = 1) {
  await actor(userId);
  return db.resultShare.findMany({
    where: {
      revokedAt: null,
      result: { published: true },
      organization: {
        active: true,
        memberships: { some: { userId, active: true } },
      },
    },
    select: {
      resultId: true,
      displayName: true,
      organization: { select: { name: true } },
      result: { select: { percentage: true, createdAt: true } },
    },
    orderBy: { grantedAt: "desc" },
    take: 20,
    skip: (page - 1) * 20,
  });
}
