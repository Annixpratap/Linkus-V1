import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { AccessError, requireRole } from "@/features/identity/service";
import { InterviewInputError } from "./service";

const criterionSchema = z.object({
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().min(2).max(1000),
  weight: z.number().int().min(1).max(100),
  anchors: z.tuple([
    z.string().trim().min(1).max(500),
    z.string().trim().min(1).max(500),
    z.string().trim().min(1).max(500),
    z.string().trim().min(1).max(500),
    z.string().trim().min(1).max(500),
  ]),
}).strict();

const criteriaSchema = z.array(criterionSchema).min(1).max(20);

type Criterion = z.infer<typeof criterionSchema>;
type Transaction = Prisma.TransactionClient;

function criteriaData(versionId: string, criteria: Criterion[]) {
  return criteria.map((criterion, index) => ({
    versionId,
    position: index + 1,
    title: criterion.title,
    description: criterion.description,
    weight: criterion.weight,
    anchor0: criterion.anchors[0],
    anchor1: criterion.anchors[1],
    anchor2: criterion.anchors[2],
    anchor3: criterion.anchors[3],
    anchor4: criterion.anchors[4],
  }));
}

async function lockRubricVersion(tx: Transaction, versionId: string) {
  await tx.$queryRaw`SELECT "id" FROM "InterviewRubricVersion" WHERE "id" = ${versionId} FOR UPDATE`;
  return tx.interviewRubricVersion.findUnique({
    where: { id: versionId },
    select: { id: true, rubricId: true, number: true, status: true, rubric: { select: { title: true, domainId: true } } },
  });
}

export async function createInterviewRubric(
  userId: string,
  domainId: string,
  title: string,
  inputCriteria: unknown,
) {
  await requireRole(userId, "ADMIN");
  const data = z.object({
    domainId: z.string().trim().min(1).max(128),
    title: z.string().trim().min(2).max(100),
  }).strict().parse({ domainId, title });
  const criteria = criteriaSchema.parse(inputCriteria);
  return db.$transaction(async (tx) => {
    if (!(await tx.domain.findUnique({ where: { id: data.domainId }, select: { id: true } }))) throw new AccessError();
    const rubric = await tx.interviewRubric.create({
      data: {
        domainId: data.domainId,
        title: data.title,
        createdById: userId,
        versions: { create: { number: 1 } },
      },
      select: { id: true, versions: { select: { id: true, number: true } } },
    });
    const version = rubric.versions[0];
    for (const criterion of criteriaData(version.id, criteria)) {
      await tx.interviewRubricCriterion.create({ data: criterion });
    }
    await tx.auditEvent.create({
      data: { actorId: userId, action: "INTERVIEW_RUBRIC_CREATED", targetId: version.id, detail: "Draft interview rubric version created" },
    });
    return { rubricId: rubric.id, versionId: version.id, versionNumber: version.number };
  });
}

export async function updateInterviewRubricDraft(userId: string, versionId: string, inputCriteria: unknown) {
  await requireRole(userId, "ADMIN");
  const id = z.string().trim().min(1).max(128).parse(versionId);
  const criteria = criteriaSchema.parse(inputCriteria);
  return db.$transaction(async (tx) => {
    const version = await lockRubricVersion(tx, id);
    if (!version || version.status !== "DRAFT") throw new InterviewInputError("Only a draft rubric can be edited.");
    await tx.interviewRubricCriterion.deleteMany({ where: { versionId: id } });
    for (const criterion of criteriaData(id, criteria)) {
      await tx.interviewRubricCriterion.create({ data: criterion });
    }
    await tx.auditEvent.create({
      data: { actorId: userId, action: "INTERVIEW_RUBRIC_DRAFT_UPDATED", targetId: id, detail: "Draft criteria replaced" },
    });
  });
}

export async function createInterviewRubricRevision(userId: string, rubricId: string) {
  await requireRole(userId, "ADMIN");
  const id = z.string().trim().min(1).max(128).parse(rubricId);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "InterviewRubric" WHERE "id" = ${id} FOR UPDATE`;
    const rubric = await tx.interviewRubric.findUnique({
      where: { id },
      select: {
        id: true,
        versions: {
          orderBy: { number: "desc" },
          take: 1,
          select: { id: true, number: true, status: true, criteria: { orderBy: { position: "asc" } } },
        },
      },
    });
    const latest = rubric?.versions[0];
    if (!latest || latest.status !== "PUBLISHED") {
      throw new InterviewInputError("Publish the current draft before creating another version.");
    }
    const version = await tx.interviewRubricVersion.create({
      data: { rubricId: id, number: latest.number + 1 },
      select: { id: true, number: true },
    });
    for (const criterion of latest.criteria) {
      await tx.interviewRubricCriterion.create({
        data: {
          versionId: version.id,
          position: criterion.position,
          title: criterion.title,
          description: criterion.description,
          weight: criterion.weight,
          anchor0: criterion.anchor0,
          anchor1: criterion.anchor1,
          anchor2: criterion.anchor2,
          anchor3: criterion.anchor3,
          anchor4: criterion.anchor4,
        },
      });
    }
    await tx.auditEvent.create({
      data: { actorId: userId, action: "INTERVIEW_RUBRIC_VERSION_CREATED", targetId: version.id, detail: `Draft version ${version.number} copied from published version ${latest.number}` },
    });
    return version;
  });
}

export async function publishInterviewRubric(userId: string, versionId: string) {
  await requireRole(userId, "ADMIN");
  const id = z.string().trim().min(1).max(128).parse(versionId);
  return db.$transaction(async (tx) => {
    const target = await tx.interviewRubricVersion.findUnique({ where: { id }, select: { rubricId: true } });
    if (!target) throw new AccessError();
    await tx.$queryRaw`SELECT "id" FROM "InterviewRubric" WHERE "id" = ${target.rubricId} FOR UPDATE`;
    const version = await lockRubricVersion(tx, id);
    if (!version || version.status !== "DRAFT") throw new InterviewInputError("Only a draft rubric can be published.");
    const criteria = await tx.interviewRubricCriterion.findMany({
      where: { versionId: id },
      orderBy: { position: "asc" },
      select: { weight: true },
    });
    if (criteria.length < 1 || criteria.length > 20 || criteria.reduce((total, item) => total + item.weight, 0) !== 100) {
      throw new InterviewInputError("A rubric needs 1–20 anchored criteria with weights totaling 100.");
    }
    const [clock] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    await tx.interviewRubricVersion.update({ where: { id }, data: { status: "PUBLISHED", publishedAt: clock.now } });
    await tx.auditEvent.create({
      data: { actorId: userId, action: "INTERVIEW_RUBRIC_PUBLISHED", targetId: id, detail: `Published ${version.rubric.title} version ${version.number}` },
    });
  });
}

export async function adminInterviewRubrics(userId: string) {
  await requireRole(userId, "ADMIN");
  return db.interviewRubric.findMany({
    orderBy: [{ domain: { name: "asc" } }, { title: "asc" }],
    take: 100,
    select: {
      id: true,
      title: true,
      domain: { select: { name: true } },
      versions: {
        orderBy: { number: "desc" },
        select: {
          id: true,
          number: true,
          status: true,
          publishedAt: true,
          criteria: {
            orderBy: { position: "asc" },
            select: { title: true, description: true, weight: true, anchor0: true, anchor1: true, anchor2: true, anchor3: true, anchor4: true },
          },
        },
      },
    },
  });
}
