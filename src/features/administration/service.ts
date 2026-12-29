import { db } from "@/lib/db";
import { clerkKeysPresent } from "@/lib/clerk-config";
import { requireRole, AccessError } from "@/features/identity/service";
import { z } from "zod";
import { enqueueInterviewNotification } from "@/features/interviews/notifications";
export const questionInput = z.object({
  text: z.string().trim().min(5).max(2000),
  topic: z.string().trim().min(2).max(100),
  options: z.array(z.string().trim().min(1).max(500)).length(4),
  correctIndex: z.number().int().min(0).max(3),
});
const versionInput = z.object({
  timeLimitMinutes: z.number().int().min(1).max(180),
  questions: z.array(questionInput).min(1).max(100),
});
const draftInput = versionInput.extend({ assessmentId: z.string() });
const assessmentInput = versionInput.extend({
  domainId: z.string().min(1, "Choose a domain."),
  title: z.string().trim().min(3).max(100),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]),
});
export async function adminDashboard(userId: string, page = 1) {
  await requireRole(userId, "ADMIN");
  const [
    applications,
    domains,
    assessments,
    audits,
    organizations,
    memberships,
    applicationCount,
    auditCount,
    membershipCount,
    pendingApplicationCount,
    activeMembershipCount,
  ] = await Promise.all([
    db.interviewerApplication.findMany({
      include: {
        user: true,
        domain: true,
        // Who stepped aside, never why.
        recusals: { select: { reviewerId: true, reviewer: { select: { name: true } } } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 20,
      skip: (page - 1) * 20,
    }),
    db.domain.findMany({ include: { topics: true } }),
    db.assessment.findMany({
      orderBy: [{ title: "asc" }, { id: "asc" }],
      include: { versions: { orderBy: { number: "desc" } } },
    }),
    db.auditEvent.findMany({
      include: { actor: { select: { name: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 20,
      skip: (page - 1) * 20,
    }),
    db.organization.findMany({ orderBy: { name: "asc" } }),
    db.organizationMembership.findMany({
      include: { organization: true, user: true },
      orderBy: [{ organizationId: "asc" }, { userId: "asc" }],
      take: 20,
      skip: (page - 1) * 20,
    }),
    db.interviewerApplication.count(),
    db.auditEvent.count(),
    db.organizationMembership.count(),
    db.interviewerApplication.count({ where: { status: "PENDING" } }),
    db.organizationMembership.count({ where: { active: true } }),
  ]);
  return {
    applications,
    domains,
    assessments,
    audits,
    organizations,
    memberships,
    applicationCount,
    auditCount,
    membershipCount,
    pendingApplicationCount,
    activeMembershipCount,
  };
}
export async function reviewApplication(
  userId: string,
  id: string,
  status: string,
  reason: string,
) {
  await requireRole(userId, "ADMIN");
  const decision = z.enum(["APPROVED", "REJECTED"]).parse(status);
  const detail = z.string().trim().min(5).max(1000).parse(reason);
  await db.$transaction(async (tx) => {
    const application = await tx.interviewerApplication.findUnique({
      where: { id },
    });
    if (!application || application.userId === userId)
      throw new AccessError("Cannot review your own application");
    for (const actorId of [...new Set([userId, application.userId])].sort()) {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${actorId} FOR UPDATE`;
    }
    await tx.$queryRaw`SELECT "id" FROM "InterviewerApplication" WHERE "id" = ${id} FOR UPDATE`;
    if (await tx.applicationRecusal.count({ where: { applicationId: id, reviewerId: userId } }))
      throw new AccessError("You stepped aside from this application");
    await tx.interviewerApplication.update({
      where: { id },
      data: { status: decision, reason: detail },
    });
    const decisionAudit = await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: `INTERVIEWER_${decision}`,
        targetId: id,
        detail,
      },
    });
    if (decision === "REJECTED") {
      const now = await tx.$queryRaw<
        { now: Date }[]
      >`SELECT clock_timestamp() AS now`;
      const affected = await tx.interviewSession.findMany({
        where: {
          interviewerId: application.userId,
          domainId: application.domainId,
          status: "SCHEDULED",
          startsAt: { gt: now[0].now },
        },
        select: { id: true },
      });
      if (affected.length) {
        await tx.interviewSession.updateMany({
          where: {
            id: { in: affected.map(({ id: sessionId }) => sessionId) },
            status: "SCHEDULED",
          },
          data: { status: "REASSIGNMENT_REQUIRED", meetingUrl: null },
        });
        await tx.auditEvent.createMany({
          data: affected.map(({ id: sessionId }) => ({
            actorId: userId,
            action: "INTERVIEW_SESSION_REASSIGNMENT_REQUIRED",
            targetId: sessionId,
            detail: "Assigned interviewer approval was revoked",
          })),
        });
        for (const { id: sessionId } of affected) {
          await enqueueInterviewNotification(
            tx,
            sessionId,
            "REASSIGNMENT_REQUIRED",
            decisionAudit.id,
          );
        }
      }
    }
  });
}
// Stepping aside is final for that administrator. It takes the same locks as
// reviewApplication, so a recusal and a decision cannot both win.
export async function recuseFromApplication(
  userId: string,
  id: string,
  reason: string,
) {
  await requireRole(userId, "ADMIN");
  const note = z.string().trim().min(10).max(1000).parse(reason);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
    await tx.$queryRaw`SELECT "id" FROM "InterviewerApplication" WHERE "id" = ${id} FOR UPDATE`;
    const application = await tx.interviewerApplication.findUnique({
      where: { id },
      select: { userId: true },
    });
    if (!application || application.userId === userId) throw new AccessError();
    const { count } = await tx.applicationRecusal.createMany({
      data: { applicationId: id, reviewerId: userId, reason: note },
      skipDuplicates: true,
    });
    if (count)
      await tx.auditEvent.create({
        data: {
          actorId: userId,
          action: "INTERVIEWER_REVIEW_RECUSED",
          targetId: id,
          detail: "Administrator stepped aside; another administrator must decide",
        },
      });
  });
}
export async function saveTopic(userId: string, input: unknown) {
  await requireRole(userId, "ADMIN");
  const data = z
    .object({
      id: z.string().optional(),
      domainId: z.string(),
      title: z.string().trim().min(2).max(100),
      description: z.string().trim().min(5).max(2000),
    })
    .parse(input);
  const { id, ...values } = data;
  await db.$transaction(async (tx) => {
    const topic = id
      ? await tx.syllabusTopic.update({ where: { id }, data: values })
      : await tx.syllabusTopic.create({ data: values });
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "SYLLABUS_UPDATED",
        targetId: topic.id,
        detail: values.title,
      },
    });
  });
}
function draftVersion(data: z.infer<typeof versionInput>, number: number) {
  return {
    number,
    timeLimitMinutes: data.timeLimitMinutes,
    questions: {
      create: data.questions.map((q, position) => ({
        text: q.text,
        topic: q.topic,
        position,
        points: 1,
        options: {
          create: q.options.map((text, index) => ({
            text,
            position: index,
            correct: index === q.correctIndex,
          })),
        },
      })),
    },
  };
}
// Create a quiz with its first draft, so an empty installation can start.
export async function createAssessment(userId: string, input: unknown) {
  await requireRole(userId, "ADMIN");
  const data = assessmentInput.parse(input);
  return db.$transaction(async (tx) => {
    // The domain lock makes the duplicate-title check safe under double submit.
    const domain = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Domain" WHERE id = ${data.domainId} FOR UPDATE`;
    if (!domain.length) throw new AccessError();
    if (await tx.assessment.count({
      where: { domainId: data.domainId, title: { equals: data.title, mode: "insensitive" } },
    }))
      throw new Error("ASSESSMENT_EXISTS");
    const assessment = await tx.assessment.create({
      data: {
        domainId: data.domainId,
        title: data.title,
        level: data.level,
        versions: { create: draftVersion(data, 1) },
      },
      include: { versions: { select: { id: true } } },
    });
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "ASSESSMENT_CREATED",
        targetId: assessment.id,
        detail: data.title,
      },
    });
    return assessment;
  });
}
export async function createDraft(userId: string, input: unknown) {
  await requireRole(userId, "ADMIN");
  const data = draftInput.parse(input);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Assessment" WHERE id = ${data.assessmentId} FOR UPDATE`;
    const last = await tx.assessmentVersion.findFirst({
      where: { assessmentId: data.assessmentId },
      orderBy: { number: "desc" },
    });
    const version = await tx.assessmentVersion.create({
      data: {
        assessmentId: data.assessmentId,
        ...draftVersion(data, (last?.number ?? 0) + 1),
      },
    });
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "ASSESSMENT_DRAFTED",
        targetId: version.id,
        detail: `Version ${version.number}`,
      },
    });
    return version;
  });
}
export async function editDraftQuestion(
  userId: string,
  versionId: string,
  position: number,
  input: unknown,
) {
  await requireRole(userId, "ADMIN");
  const q = questionInput.parse(input);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "AssessmentVersion" WHERE id = ${versionId} FOR UPDATE`;
    const v = await tx.assessmentVersion.findUnique({
      where: { id: versionId },
    });
    if (v?.status !== "DRAFT")
      throw new AccessError("Only drafts can be edited");
    const question = await tx.question.findUniqueOrThrow({
      where: { versionId_position: { versionId, position } },
    });
    await tx.option.deleteMany({ where: { questionId: question.id } });
    await tx.question.update({
      where: { id: question.id },
      data: {
        text: q.text,
        topic: q.topic,
        options: {
          create: q.options.map((text, index) => ({
            text,
            position: index,
            correct: index === q.correctIndex,
          })),
        },
      },
    });
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "DRAFT_EDITED",
        targetId: versionId,
        detail: `Question ${position + 1}`,
      },
    });
  });
}
export async function publishVersion(userId: string, id: string) {
  await requireRole(userId, "ADMIN");
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "AssessmentVersion" WHERE id = ${id} FOR UPDATE`;
    const version = await tx.assessmentVersion.findUnique({
      where: { id },
      include: { questions: { include: { options: true } } },
    });
    if (!version || version.status !== "DRAFT")
      throw new AccessError("Only drafts can be published");
    if (
      version.questions.length !== 10 ||
      version.questions.some(
        (q) =>
          q.points !== 1 ||
          q.options.length !== 4 ||
          q.options.filter((o) => o.correct).length !== 1,
      )
    )
      throw new Error(
        "Publication requires ten equal-point questions with four options and one key each",
      );
    await tx.assessmentVersion.update({
      where: { id },
      data: { status: "PUBLISHED", publishedAt: new Date() },
    });
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "ASSESSMENT_PUBLISHED",
        targetId: id,
        detail: `Version ${version.number}`,
      },
    });
  });
}
export class EmployerProvisioningError extends Error {}

export async function provisionEmployer(
  userId: string,
  organizationName: string,
  email: string,
) {
  await requireRole(userId, "ADMIN");
  const data = z
    .object({
      organizationName: z.string().trim().min(2).max(100),
      email: z.string().trim().toLowerCase().pipe(z.email()),
    })
    .parse({ organizationName, email });
  await db.$transaction(async (tx) => {
    const matches = await tx.user.findMany({
      where: { email: { equals: data.email, mode: "insensitive" } },
      select: { id: true },
      take: 2,
    });
    if (matches.length !== 1) {
      throw new EmployerProvisioningError(
        "Invite one unambiguous identity before granting employer access.",
      );
    }
    // Serialize grants with other operations that update this account.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${matches[0].id} FOR UPDATE`;
    const user = await tx.user.findUniqueOrThrow({
      where: { id: matches[0].id },
    });
    const demoIdentity =
      process.env.NODE_ENV !== "production" &&
      process.env.DEMO_AUTH === "true" &&
      !clerkKeysPresent &&
      user.email.toLowerCase().endsWith(".local");
    if (
      !user.active ||
      (!user.githubId && !user.clerkUserId && !demoIdentity)
    ) {
      throw new EmployerProvisioningError(
        "This account must be active and invited before employer access can be granted.",
      );
    }
    const organization = await tx.organization.upsert({
      where: { name: data.organizationName },
      update: {},
      create: { name: data.organizationName },
    });
    if (!organization.active)
      throw new EmployerProvisioningError(
        "This organization is inactive. Access cannot be granted.",
      );
    await tx.organizationMembership.upsert({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: organization.id,
        },
      },
      update: { active: true },
      create: { userId: user.id, organizationId: organization.id },
    });
    await tx.userRole.upsert({
      where: { userId_role: { userId: user.id, role: "EMPLOYER" } },
      create: { userId: user.id, role: "EMPLOYER" },
      update: {},
    });
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "EMPLOYER_PROVISIONED",
        targetId: organization.id,
        detail: user.id,
      },
    });
  });
}
export async function revokeMembership(
  userId: string,
  memberId: string,
  organizationId: string,
) {
  await requireRole(userId, "ADMIN");
  await db.$transaction(async (tx) => {
    await tx.organizationMembership.update({
      where: { userId_organizationId: { userId: memberId, organizationId } },
      data: { active: false },
    });
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "MEMBERSHIP_REVOKED",
        targetId: organizationId,
        detail: memberId,
      },
    });
  });
}
export async function draftDetails(userId: string, id: string) {
  await requireRole(userId, "ADMIN");
  return db.assessmentVersion.findUniqueOrThrow({
    where: { id },
    include: {
      questions: {
        orderBy: { position: "asc" },
        include: { options: { orderBy: { position: "asc" } } },
      },
    },
  });
}
export async function saveDomain(userId: string, input: unknown) {
  await requireRole(userId, "ADMIN");
  const data = z
    .object({
      id: z.string().optional(),
      name: z.string().trim().min(2).max(100),
      description: z.string().trim().min(5).max(2000),
    })
    .parse(input);
  const { id, ...values } = data;
  await db.$transaction(async (tx) => {
    const domain = id
      ? await tx.domain.update({ where: { id }, data: values })
      : await tx.domain.create({ data: values });
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "DOMAIN_UPDATED",
        targetId: domain.id,
        detail: values.name,
      },
    });
  });
}
export async function reviewResults(userId: string, page = 1) {
  await requireRole(userId, "ADMIN");
  const [results, totalCount] = await Promise.all([
    db.result.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 20,
      skip: (page - 1) * 20,
      select: {
        id: true,
        percentage: true,
        points: true,
        maxPoints: true,
        createdAt: true,
        published: true,
        breakdown: true,
        attempt: {
          select: {
            user: { select: { name: true } },
            version: {
              select: { number: true, assessment: { select: { title: true } } },
            },
          },
        },
      },
    }),
    db.result.count(),
  ]);
  return { results, totalCount };
}
