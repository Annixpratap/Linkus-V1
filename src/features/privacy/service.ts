import { db } from "@/lib/db";
import { AccessError, actor, requireRole } from "@/features/identity/service";
import { privacyContact } from "@/lib/app-config";
import { PrivacyOperationError } from "@/features/privacy/closure";
import { z } from "zod";

export const privacyKind = z.enum([
  "ACCESS",
  "PERSONAL_DATA_CORRECTION",
  "ERASURE",
  "GRIEVANCE",
  "ACCOUNT_CLOSURE",
]);

const requestInput = z.object({
  kind: privacyKind,
  details: z.string().trim().max(1000).optional(),
});

// Never collect real requests without a monitored contact (ADR 0031).
export const privacyIntakeAvailable =
  process.env.NODE_ENV !== "production" || Boolean(privacyContact());

export async function submitPrivacyRequest(
  userId: string,
  input: { kind: string; details?: string },
) {
  if (!privacyIntakeAvailable) throw new AccessError();
  const parsed = requestInput.parse(input);

  try {
    return await db.$transaction(async (tx) => {
      const users = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "User"
        WHERE "id" = ${userId} AND "active" = true
        FOR UPDATE
      `;
      if (users.length !== 1) throw new AccessError();

      const existing = await tx.privacyRequest.findFirst({
        where: { userId, kind: parsed.kind, status: "OPEN" },
        select: { id: true, kind: true, status: true, createdAt: true },
      });
      if (existing) return { request: existing, created: false };

      const request = await tx.privacyRequest.create({
        data: {
          userId,
          kind: parsed.kind,
          details: parsed.details || null,
        },
        select: { id: true, kind: true, status: true, createdAt: true },
      });
      await tx.auditEvent.create({
        data: {
          actorId: userId,
          action: "privacy.request.opened",
          targetId: request.id,
          detail: parsed.kind,
        },
      });
      return { request, created: true };
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      const request = await db.privacyRequest.findFirst({
        where: { userId, kind: parsed.kind, status: "OPEN" },
        select: { id: true, kind: true, status: true, createdAt: true },
      });
      if (request) return { request, created: false };
    }
    throw error;
  }
}

export async function myPrivacyRequests(userId: string) {
  if (!privacyIntakeAvailable) throw new AccessError();
  await actor(userId);
  return db.privacyRequest.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      kind: true,
      status: true,
      details: true,
      createdAt: true,
      response: true,
      resolvedAt: true,
    },
  });
}

// Record an answer. Closing an account has its own operation, so a closure
// request can be declined here but never marked done without the closure.
export async function answerPrivacyRequest(
  adminId: string,
  requestId: string,
  input: { outcome: string; response: string },
) {
  if (!privacyIntakeAvailable) throw new AccessError();
  await requireRole(adminId, "ADMIN");
  const data = z
    .object({
      outcome: z.enum(["FULFILLED", "DECLINED"]),
      response: z.string().trim().min(10, "Write a short answer for the requester.").max(1000),
    })
    .parse(input);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "PrivacyRequest" WHERE "id" = ${requestId} FOR UPDATE`;
    const request = await tx.privacyRequest.findUnique({ where: { id: requestId } });
    if (!request || request.status !== "OPEN") throw new AccessError();
    if (request.userId === adminId)
      throw new PrivacyOperationError("Another administrator must answer your request.");
    if (data.outcome === "FULFILLED" && ["ACCOUNT_CLOSURE", "ERASURE"].includes(request.kind))
      throw new PrivacyOperationError("Close the account to complete this request.");
    await tx.privacyRequest.update({
      where: { id: requestId },
      data: { status: data.outcome, response: data.response, resolvedAt: new Date(), resolvedById: adminId },
    });
    await tx.auditEvent.create({
      data: { actorId: adminId, action: `privacy.request.${data.outcome.toLowerCase()}`, targetId: requestId, detail: request.kind },
    });
  });
}

export async function adminPrivacyRequests(adminId: string, page: number) {
  if (!privacyIntakeAvailable) throw new AccessError();
  await requireRole(adminId, "ADMIN");
  const safePage = Math.max(1, Math.min(10000, Math.floor(page) || 1));
  const [items, total] = await Promise.all([
    db.privacyRequest.findMany({
      where: { status: "OPEN" },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      skip: (safePage - 1) * 20,
      take: 20,
      select: {
        id: true,
        kind: true,
        status: true,
        details: true,
        createdAt: true,
        user: { select: { id: true, email: true, name: true } },
      },
    }),
    db.privacyRequest.count({ where: { status: "OPEN" } }),
  ]);
  return { items, total, page: safePage };
}
