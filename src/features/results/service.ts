import { db } from "@/lib/db";
import { actor, requireRole, AccessError } from "@/features/identity/service";
import { z } from "zod";
import {membership,type EvidenceFilter} from "@/features/recruiting/service";
export async function readResult(userId: string, id: string, grantId?: string | string[]) {
  const user = await actor(userId);
  if (grantId !== undefined && (typeof grantId !== "string" || !z.string().uuid().safeParse(grantId).success))
    throw new AccessError();
  const shareFilter = {
    ...(grantId === undefined ? {} : { grantId }),
    revokedAt: null,
    organization: membership(userId),
  };
  const [clock] = await db.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
  const result = await db.result.findFirst({
    where: {
      id,
      published: true,
      OR: [
        ...(grantId === undefined ? [{ attempt: { userId } }] : []),
        {
          sharingExpiresAt: { gt: clock.now },
          shares: { some: shareFilter },
        },
      ],
    },
    select: {
      id: true,
      sharingExpiresAt: true,
      points: true,
      maxPoints: true,
      percentage: true,
      breakdown: true,
      createdAt: true,
      attempt: {
        select: {
          userId: true,
          version: { select: {
            number: true,
            assessment: { select: { title: true, level: true, domain: { select: { name: true } } } },
          } },
        },
      },
      shares: {
        where: shareFilter,
        select: { displayName: true, organization: { select: { name: true } } },
        take: 2,
      },
    },
  });
  if (!result) throw new AccessError();
  const owner = grantId === undefined && result.attempt.userId === userId;
  // A legacy report URL can only resolve one unambiguous organization.
  if (!owner && (result.shares.length !== 1 || result.sharingExpiresAt <= clock.now))
    throw new AccessError();
  const profile = owner ? await db.candidateProfile.findUnique({
    where: { userId }, select: { displayName: true },
  }) : null;
  return {
    id: result.id,
    owner,
    sharingExpiresAt: result.sharingExpiresAt.toISOString(),
    shareable: owner && result.sharingExpiresAt > clock.now,
    displayName: owner ? (profile?.displayName ?? user.name) : result.shares[0].displayName,
    organizationName: owner ? null : result.shares[0].organization.name,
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
export async function sharingOptions(userId: string, resultId: string, page = 1) {
  await requireRole(userId, "CANDIDATE");
  const [clock] = await db.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
  const result = await db.result.findFirst({
    where: { id: resultId, attempt: { userId } },
    select: { sharingExpiresAt: true },
  });
  if (!result)
    throw new AccessError();
  const shareable = result.sharingExpiresAt > clock.now;
  const existing = { shares: { some: { resultId, revokedAt: null } } };
  const where = shareable ? { OR: [{ active: true }, existing] } : existing;
  const [organizations, totalCount] = await Promise.all([db.organization.findMany({
    where,
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: 20,
    skip: (page - 1) * 20,
    select: {
      id: true,
      name: true,
      active: true,
      shares: {
        where: { resultId, revokedAt: null },
        select: { grantId: true, displayName: true },
      },
    },
  }), db.organization.count({ where })]);
  return {
    organizations,
    totalCount,
    sharingExpiresAt: result.sharingExpiresAt.toISOString(),
    shareable,
  };
}
export async function setShare(
  userId: string,
  resultId: string,
  organizationId: string,
  change: { grant: true; displayName: string } | { grant: false; grantId: string },
) {
  await requireRole(userId, "CANDIDATE");
  const { grant } = change;
  await db.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ sharingExpiresAt: Date }[]>`
      SELECT "sharingExpiresAt"
      FROM "Result"
      WHERE id = ${resultId}
      FOR UPDATE
    `;
    const [clock] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    if (
      !locked.length ||
      // Rechecked under the lock: the account may have closed meanwhile.
      !(await tx.user.findFirst({ where: { id: userId, active: true }, select: { id: true } })) ||
      !(await tx.result.findFirst({
        where: { id: resultId, ...(grant ? { published: true } : {}), attempt: { userId } },
      })) ||
      (grant && !(await tx.organization.findFirst({
        where: { id: organizationId, active: true },
      })))
    )
      throw new AccessError();
    if (grant && locked[0].sharingExpiresAt <= clock.now)
      throw new AccessError("This result is no longer available to employers.");
    if (grant) {
      const name = z.string().trim().min(2).max(100).parse(change.displayName);
      const current = await tx.resultShare.findUnique({
        where:{resultId_organizationId:{resultId,organizationId}},
        select:{revokedAt:true},
      });
      await tx.resultShare.upsert({
        where: { resultId_organizationId: { resultId, organizationId } },
        create: { resultId, organizationId, displayName: name },
        update: current && !current.revokedAt ? {displayName:name} : { displayName: name, revokedAt: null, grantedAt: clock.now,
          grantId: crypto.randomUUID(), shortlistedAt: null, reviewStartedAt: null, contactStatus: "NONE" },
      });
    } else {
      const grantId = z.string().uuid().parse(change.grantId);
      const revoked = await tx.resultShare.updateMany({
        where: { resultId, organizationId, grantId, revokedAt: null },
        data: { revokedAt: clock.now },
      });
      if (!revoked.count) throw new AccessError();
    }
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: grant ? "SHARE_GRANTED" : "SHARE_REVOKED",
        targetId: resultId,
        detail: grant ? organizationId : `${organizationId} · ${change.grantId}`,
      },
    });
  });
}
export async function employerResults(userId: string, page = 1, filter:EvidenceFilter={}) {
  await requireRole(userId,"EMPLOYER");
  const [clock] = await db.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
  const where = {
      revokedAt: null,
      result: { published: true, sharingExpiresAt: { gt: clock.now },
        attempt:{version:{id:filter.version,assessment:{domainId:filter.domain}}} },
      organization: membership(userId),
      ...(filter.saved ? {shortlistedAt:{not:null}} : {}),
      ...(filter.kind==="interview" ? {grantId:{in:[]}} : {}),
    };
  const [results, totalCount] = await Promise.all([db.resultShare.findMany({
    where,
    select: {
      grantId:true,reviewStartedAt:true,shortlistedAt:true,contactStatus:true,
      resultId: true,
      displayName: true,
      grantedAt: true,
      organization: { select: { name: true } },
      result: {
        select: {
          percentage: true,
          points: true,
          maxPoints: true,
          createdAt: true,
          attempt: {
            select: {
              version: {
                select: {
                  number: true,
                  id: true,
                  assessment: {
                    select: {
                      title: true,
                      level: true,
                      domain: { select: { name: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    orderBy: [{ grantedAt: "desc" }, { resultId: "desc" }, { organizationId: "desc" }],
    take: 20,
    skip: (page - 1) * 20,
  }), db.resultShare.count({ where })]);
  return { results, totalCount };
}
