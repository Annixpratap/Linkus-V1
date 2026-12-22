import { db } from "@/lib/db";
import { AccessError } from "@/features/identity/service";
import { z } from "zod";

export const RECORDING_POLICY_VERSION = "local-media-v2";

export async function interviewRecordingPreferences(
  userId: string,
  sessionId: string,
) {
  if (process.env.NODE_ENV === "production") throw new AccessError();
  const session = await db.interviewSession.findUnique({
    where: { id: sessionId },
    select: {
      candidateId: true,
      interviewerId: true,
      domain: { select: { name: true } },
      status: true,
    },
  });
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { active: true },
  });
  if (
    !session ||
    !user?.active ||
    ![session.candidateId, session.interviewerId].includes(userId)
  )
    throw new AccessError();
  const latest = await db.interviewRecordingConsent.findFirst({
    where: {
      sessionId,
      participantId: userId,
      interviewerId: session.interviewerId,
      policyVersion: RECORDING_POLICY_VERSION,
    },
    orderBy: [{ decidedAt: "desc" }, { id: "desc" }],
    select: { accepted: true },
  });
  return {
    domain: session.domain.name,
    status: session.status,
    decision: latest?.accepted ?? null,
    policyVersion: RECORDING_POLICY_VERSION,
  };
}
const inputSchema = z
  .object({ sessionId: z.string().min(1).max(128), accepted: z.boolean() })
  .strict();

/** Local synthetic consent intake only. This does not enable recording. */
export async function recordInterviewConsent(userId: string, input: unknown) {
  if (process.env.NODE_ENV === "production")
    throw new AccessError("Recording policy is not approved for production.");
  const { sessionId, accepted } = inputSchema.parse(input);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "InterviewSession" WHERE "id" = ${sessionId} FOR UPDATE`;
    const session = await tx.interviewSession.findUnique({
      where: { id: sessionId },
      select: {
        candidateId: true,
        interviewerId: true,
        domainId: true,
        status: true,
      },
    });
    if (
      !session ||
      (userId !== session.candidateId && userId !== session.interviewerId)
    )
      throw new AccessError();
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { active: true },
    });
    if (!user?.active) throw new AccessError();
    // Withdrawal remains possible after cancellation or approval revocation.
    if (accepted) {
      if (
        await tx.interviewRecordingConsent.findFirst({
          where: {
            sessionId,
            participantId: userId,
            interviewerId: session.interviewerId,
            policyVersion: RECORDING_POLICY_VERSION,
            accepted: false,
          },
          select: { id: true },
        })
      )
        throw new AccessError();
      if (!["SCHEDULED", "IN_PROGRESS"].includes(session.status))
        throw new AccessError();
      const approved = await tx.interviewerApplication.findFirst({
        where: {
          userId: session.interviewerId,
          domainId: session.domainId,
          status: "APPROVED",
          user: { active: true },
        },
        select: { id: true },
      });
      if (!approved) throw new AccessError();
    }
    const decision = await tx.interviewRecordingConsent.create({
      data: {
        sessionId,
        participantId: userId,
        interviewerId: session.interviewerId,
        policyVersion: RECORDING_POLICY_VERSION,
        accepted,
      },
      select: {
        id: true,
        accepted: true,
        policyVersion: true,
        decidedAt: true,
      },
    });
    if (!accepted) {
      const starts = await tx.interviewRecordingJob.findMany({
        where: { sessionId, operation: "START" },
        select: { generation: true },
      });
      await tx.interviewRecordingJob.updateMany({
        where: { sessionId, operation: "START", status: "PENDING" },
        data: { status: "CANCELLED" },
      });
      for (const { generation } of starts) {
        await tx.interviewRecordingJob.upsert({
          where: {
            sessionId_generation_operation: {
              sessionId,
              generation,
              operation: "STOP",
            },
          },
          create: { sessionId, generation, operation: "STOP" },
          update: {},
        });
      }
    }
    return decision;
  });
}
