import { z } from "zod";
import { db } from "@/lib/db";
import { AccessError, requireRole } from "@/features/identity/service";

export type EvidenceFilter = {
  domain?: string;
  saved?: boolean;
  kind?: string;
  version?: string;
};
// One decimal everywhere recruiters compare scores. Truncate rather than round
// so a displayed score never exceeds the stored one.
export function formatScore(
  value: number | string | { toString(): string } | null,
) {
  const number = value === null ? NaN : Number(value);
  return Number.isFinite(number)
    ? (Math.floor(number * 10 + 1e-9) / 10).toFixed(1)
    : "Not scored";
}

// Fixed locale and zone keep server output identical for every viewer.
export function formatDay(date: Date) {
  return date.toLocaleDateString("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const returnKeys = ["view", "domain", "kind", "version", "saved", "page", "board"];
// Rebuild a recruiter return path from known filter keys only, so a crafted
// link cannot redirect elsewhere.
export function employerReturnPath(from?: string | string[]) {
  const raw = typeof from === "string" ? from.slice(0, 600) : "";
  const source = new URLSearchParams(raw);
  const query = new URLSearchParams();
  for (const key of returnKeys) {
    const value = source.get(key);
    if (value && /^[\w-]{1,128}$/.test(value)) query.set(key, value);
  }
  const text = query.toString();
  return text ? "/employer?" + text : "/employer";
}

export type ContactDates = Record<
  string,
  { requestedAt?: Date; repliedAt?: Date }
>;

// Contact dates come from the audit trail of exact grants that are visible to
// the recruiter's active organizations. Never pass client-supplied IDs here.
export async function contactDates(
  userId: string,
  grants: { quiz: string[]; interview: string[] },
): Promise<ContactDates> {
  await requireRole(userId, "EMPLOYER");
  const quiz = grants.quiz.slice(0, 100);
  const interview = grants.interview.slice(0, 100);
  if (!quiz.length && !interview.length) return {};
  const [quizShares, interviewShares] = await Promise.all([
    quiz.length
      ? db.resultShare.findMany({
          where: {
            grantId: { in: quiz },
            revokedAt: null,
            organization: membership(userId),
          },
          select: { grantId: true },
        })
      : [],
    interview.length
      ? db.interviewEvaluationShare.findMany({
          where: {
            id: { in: interview },
            revokedAt: null,
            organization: membership(userId),
          },
          select: { id: true },
        })
      : [],
  ]);
  const visible = [
    ...quizShares.map((s) => s.grantId),
    ...interviewShares.map((s) => s.id),
  ];
  if (!visible.length) return {};
  const events = await db.auditEvent.findMany({
    where: {
      targetId: { in: visible },
      action: {
        in: [
          "EVIDENCE_REQUEST",
          "EVIDENCE_ACCEPT",
          "EVIDENCE_DECLINE",
          "EVIDENCE_WITHDRAW",
        ],
      },
    },
    orderBy: { createdAt: "desc" },
    select: { targetId: true, action: true, createdAt: true },
    take: 1000,
  });
  const dates: ContactDates = {};
  for (const event of events) {
    const entry = (dates[event.targetId] ??= {});
    if (event.action === "EVIDENCE_REQUEST") entry.requestedAt ??= event.createdAt;
    else entry.repliedAt ??= event.createdAt;
  }
  return dates;
}

export async function roleDomains(userId: string) {
  await requireRole(userId, "EMPLOYER");
  return db.domain.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
    take: 100,
  });
}
export function membership(userId: string) {
  return {
    active: true,
    memberships: {
      some: {
        userId,
        active: true,
        user: { active: true, roles: { some: { role: "EMPLOYER" } } },
      },
    },
  };
}
export const publishedEvaluation = {
  status: "PUBLISHED",
  corrections: { none: { status: "PUBLISHED" } },
  session: { conflicts: { none: { blocking: true } } },
};

const command = z.object({
  kind: z.enum(["quiz", "interview"]),
  grant: z.string().min(1).max(128),
  operation: z.enum([
    "start",
    "save",
    "remove",
    "request",
    "accept",
    "decline",
    "withdraw",
  ]),
});

export async function updateEvidence(userId: string, input: unknown) {
  const { kind, grant, operation } = command.parse(input);
  const candidate = ["accept", "decline", "withdraw"].includes(operation);
  await requireRole(userId, candidate ? "CANDIDATE" : "EMPLOYER");
  await db.$transaction(async (tx) => {
    const [clock] = await tx.$queryRaw<
      { now: Date }[]
    >`SELECT clock_timestamp() AS now`;
    const organization = candidate ? { active: true } : membership(userId);
    const transition = {
      start: {
        from: { reviewStartedAt: null, shortlistedAt: null },
        to: { reviewStartedAt: clock.now },
      },
      save: { from: { shortlistedAt: null }, to: { shortlistedAt: clock.now } },
      remove: {
        from: { shortlistedAt: { not: null } },
        to: { shortlistedAt: null, reviewStartedAt: null },
      },
      request: {
        from: { contactStatus: "NONE" },
        to: { contactStatus: "REQUESTED" },
      },
      accept: {
        from: { contactStatus: "REQUESTED" },
        to: { contactStatus: "ACCEPTED" },
      },
      decline: {
        from: { contactStatus: "REQUESTED" },
        to: { contactStatus: "DECLINED" },
      },
      withdraw: {
        from: { contactStatus: "ACCEPTED" },
        to: { contactStatus: "DECLINED" },
      },
    }[operation];
    const base = { organization, revokedAt: null, ...transition.from };
    const result =
      kind === "quiz"
        ? await tx.resultShare.updateMany({
            where: {
              ...base,
              grantId: grant,
              result: {
                published: true,
                sharingExpiresAt: { gt: clock.now },
                ...(candidate
                  ? { attempt: { userId, user: { active: true } } }
                  : {}),
              },
            },
            data: transition.to,
          })
        : await tx.interviewEvaluationShare.updateMany({
            where: {
              ...base,
              id: grant,
              evaluation: publishedEvaluation,
              ...(candidate
                ? { candidateId: userId, owner: { active: true } }
                : {}),
            },
            data: transition.to,
          });
    if (result.count !== 1) throw new AccessError();
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "EVIDENCE_" + operation.toUpperCase(),
        targetId: grant,
        detail: kind,
      },
    });
  });
}

export async function contactInbox(userId: string, page = 1) {
  await requireRole(userId, "CANDIDATE");
  const where = {
    revokedAt: null,
    organization: { active: true },
    contactStatus: { in: ["REQUESTED", "ACCEPTED"] },
  };
  const select = {
    organization: { select: { name: true } },
    contactStatus: true,
  };
  const [quizzes, interviews] = await db.$transaction([
    db.resultShare.findMany({
      where: {
        ...where,
        result: {
          published: true,
          sharingExpiresAt: { gt: new Date() },
          attempt: { userId },
        },
      },
      select: {
        ...select,
        grantId: true,
        result: {
          select: {
            attempt: {
              select: {
                version: {
                  select: {
                    number: true,
                    assessment: { select: { title: true } },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: [{ grantedAt: "desc" }, { grantId: "asc" }],
      take: 11,
      skip: (page - 1) * 10,
    }),
    db.interviewEvaluationShare.findMany({
      where: { ...where, candidateId: userId, evaluation: publishedEvaluation },
      select: {
        ...select,
        id: true,
        evaluation: {
          select: {
            revision: true,
            session: {
              select: { startsAt: true, domain: { select: { name: true } } },
            },
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: 11,
      skip: (page - 1) * 10,
    }),
  ]);
  return {
    hasMore: quizzes.length > 10 || interviews.length > 10,
    requests: [
      ...quizzes
        .slice(0, 10)
        .map((s) => ({
          kind: "quiz",
          grant: s.grantId,
          title:
            s.result.attempt.version.assessment.title +
            " v" +
            s.result.attempt.version.number,
          company: s.organization.name,
          status: s.contactStatus,
        })),
      ...interviews
        .slice(0, 10)
        .map((s) => ({
          kind: "interview",
          grant: s.id,
          title:
            s.evaluation.session.domain.name +
            " interview · " +
            s.evaluation.session.startsAt.toUTCString() +
            " · revision " +
            s.evaluation.revision,
          company: s.organization.name,
          status: s.contactStatus,
        })),
    ],
  };
}
