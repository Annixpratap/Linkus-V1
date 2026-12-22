import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { db } from "@/lib/db";
import { AccessError } from "@/features/identity/service";
import { RECORDING_POLICY_VERSION } from "./recording-consent";
import { z } from "zod";

export async function recentRooms(userId: string, professional: boolean) {
  if (process.env.NODE_ENV === "production" || process.env.DEMO_AUTH !== "true")
    return [];
  const list = await db.interviewSession.findMany({
    where: {
      ...(professional ? { interviewerId: userId } : { candidateId: userId }),
      status: "COMPLETED",
      endsAt: { gte: new Date(Date.now() - 86400000) },
      recordingConsents: {
        some: {
          participantId: userId,
          accepted: true,
          policyVersion: RECORDING_POLICY_VERSION,
        },
      },
    },
    select: { id: true, startsAt: true, domain: { select: { name: true } } },
    orderBy: { startsAt: "desc" },
    take: 24,
  });
  return list;
}

const command = z
  .object({
    op: z.enum([
      "join",
      "pulse",
      "leave",
      "read",
      "candidate",
      "interviewer",
      "suggest",
      "review",
    ]),
    line: z.number().int().min(0).max(10000).optional(),
    wording: z.string().trim().min(1).max(600).optional(),
    approve: z.boolean().optional(),
    connection: z.string().uuid().optional(),
    offer: z.string().min(1).max(65536).optional(),
  })
  .strict();

export async function roomAccess(userId: string, id: string, live = false) {
  if (process.env.NODE_ENV === "production" || process.env.DEMO_AUTH !== "true")
    throw new AccessError();
  const s = await db.interviewSession.findFirst({
    where: {
      id,
      OR: [{ candidateId: userId }, { interviewerId: userId }],
      candidate: { active: true, roles: { some: { role: "CANDIDATE" } } },
      interviewer: { active: true },
      conflicts: { none: { status: "OPEN" } },
      status: { in: ["SCHEDULED", "IN_PROGRESS", "COMPLETED"] },
    },
    select: {
      candidateId: true,
      interviewerId: true,
      domainId: true,
      domain: { select: { name: true } },
      startsAt: true,
      endsAt: true,
      status: true,
    },
  });
  if (
    !s ||
    !(await db.interviewerApplication.findFirst({
      where: {
        domainId: s.domainId,
        userId: s.interviewerId,
        status: "APPROVED",
      },
      select: { id: true },
    }))
  )
    throw new AccessError();
  const canJoin =
    s.status === "IN_PROGRESS" &&
    s.startsAt.getTime() <= Date.now() &&
    s.endsAt.getTime() > Date.now();
  if (live && !canJoin) throw new AccessError();
  const role = userId === s.candidateId ? "candidate" : "interviewer";
  const key = createHash("sha256")
    .update(JSON.stringify([id, s.candidateId, s.interviewerId, s.startsAt]))
    .digest("hex");
  return {
    key,
    role,
    canJoin,
    endsAtMs: s.endsAt.getTime(),
    domain: s.domain.name,
    interviewerId: s.interviewerId,
    candidateId: s.candidateId,
  };
}

export async function mediaRequest(
  userId: string,
  id: string,
  input: unknown,
  range: string | null,
) {
  const data = command.parse(input);
  const live = ["join", "pulse", "leave"].includes(data.op);
  if (live && (!data.connection || (data.op === "join" && !data.offer)))
    throw new AccessError();
  const { key, role, interviewerId, candidateId, endsAtMs } = await roomAccess(
    userId,
    id,
    live,
  );
  let allowed = false;
  if (
    data.op === "suggest" &&
    (role !== "candidate" || data.line === undefined || !data.wording)
  )
    throw new AccessError();
  if (
    data.op === "review" &&
    (role !== "interviewer" ||
      data.line === undefined ||
      data.approve === undefined)
  )
    throw new AccessError();
  if (data.op === "pulse") {
    const where = {
      sessionId: id,
      interviewerId,
      policyVersion: RECORDING_POLICY_VERSION,
    };
    const [grants, withdrawals] = await db.$transaction([
      db.interviewRecordingConsent.findMany({
        where: {
          ...where,
          accepted: true,
          participantId: { in: [candidateId, interviewerId] },
        },
        select: { participantId: true },
        distinct: ["participantId"],
      }),
      db.interviewRecordingConsent.count({
        where: { ...where, accepted: false },
      }),
    ]);
    allowed = grants.length === 2 && withdrawals === 0;
  }
  const secret = await readFile(".local/media-token", "utf8");
  return fetch("http://127.0.0.1:8789/", {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + secret,
      ...(range && /^bytes=\d+-\d*$/.test(range) ? { Range: range } : {}),
    },
    body: JSON.stringify({ ...data, key, role, allowed, endsAtMs }),
    signal: AbortSignal.timeout(15000),
  });
}
