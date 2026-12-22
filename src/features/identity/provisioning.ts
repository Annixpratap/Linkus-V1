import { db } from "@/lib/db";
import { z } from "zod";

// Trusted operator entry point. Never expose this bootstrap operation as a web action.
export async function provisionIdentity(input: unknown) {
  const data = z
    .object({
      email: z.email().transform((value) => value.trim().toLowerCase()),
      githubId: z
        .string()
        .regex(/^[1-9]\d*$/)
        .optional(),
      clerkUserId: z
        .string()
        .regex(/^user_[A-Za-z0-9]+$/)
        .optional(),
      name: z.string().trim().min(2).max(100),
      bootstrapAdmin: z.boolean().default(false),
      actorId: z.string().optional(),
    })
    .refine((value) => Boolean(value.githubId) !== Boolean(value.clerkUserId), {
      message: "Provide exactly one provider account ID",
    })
    .parse(input);
  if (data.email.endsWith(".local"))
    throw new Error("Demo identities cannot use real sign-in");
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(78512831)`;
    if (data.bootstrapAdmin) {
      if (await tx.userRole.count({ where: { role: "ADMIN" } })) {
        throw new Error("An administrator already exists; bootstrap is closed");
      }
    } else {
      const operator =
        data.actorId &&
        (await tx.user.findFirst({
          where: {
            id: data.actorId,
            active: true,
            roles: { some: { role: "ADMIN" } },
          },
          select: { id: true },
        }));
      if (!operator)
        throw new Error("An active administrator actor ID is required");
    }
    const collision = await tx.user.findFirst({
      where: {
        OR: [
          { email: { equals: data.email, mode: "insensitive" } },
          ...(data.githubId ? [{ githubId: data.githubId }] : []),
          ...(data.clerkUserId ? [{ clerkUserId: data.clerkUserId }] : []),
        ],
      },
      select: { id: true },
    });
    if (collision)
      throw new Error(
        "An identity already exists; automatic linking or reassignment is not allowed",
      );
    const user = await tx.user.create({
      data: {
        email: data.email,
        name: data.name,
        githubId: data.githubId,
        clerkUserId: data.clerkUserId,
        roles: {
          create: { role: data.bootstrapAdmin ? "ADMIN" : "CANDIDATE" },
        },
      },
    });
    await tx.auditEvent.create({
      data: {
        actorId: data.bootstrapAdmin ? user.id : data.actorId!,
        action: data.bootstrapAdmin
          ? "ADMIN_BOOTSTRAPPED"
          : data.githubId
            ? "GITHUB_INVITED"
            : "CLERK_ID_INVITED",
        targetId: user.id,
        detail: "Operator provisioned an explicit provider identity",
      },
    });
    return { id: user.id };
  });
}
