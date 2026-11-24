import { db } from "@/lib/db";
export class AccessError extends Error {
  constructor(message = "Not found or access denied") {
    super(message);
  }
}
export async function actor(id: string) {
  const user = await db.user.findUnique({
    where: { id },
    include: { roles: true },
  });
  if (!user?.active) throw new AccessError();
  return user;
}
export async function requireRole(id: string, role: string) {
  const user = await actor(id);
  if (!user.roles.some((r) => r.role === role)) throw new AccessError();
  return user;
}
export async function requireApprovedInterviewer(id: string, domainId: string) {
  await actor(id);
  if (
    !(await db.interviewerApplication.findFirst({
      where: { userId: id, domainId, status: "APPROVED" },
    }))
  )
    throw new AccessError("Domain approval required");
}
