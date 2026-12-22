import { db } from "@/lib/db";

type ClerkInvitation = {
  id: string;
  email: string;
  active: boolean;
  clerkUserId: string | null;
  githubId: string | null;
};

export function matchingClerkInvitation(
  matches: ClerkInvitation[],
  clerkUserId: string,
  githubId: string | null,
) {
  if (matches.length !== 1) return null;
  const user = matches[0];
  if (!user.active || user.email.toLowerCase().endsWith(".local")) return null;
  if (user.clerkUserId && user.clerkUserId !== clerkUserId) return null;
  if (githubId && user.githubId && user.githubId !== githubId) return null;
  return { id: user.id };
}

// A Clerk ID is explicitly provisioned for email/password or Google users.
// The existing numeric GitHub binding remains valid for GitHub-only invitees.
// If the two identifiers resolve to different Linkus users, deny access.
export async function invitedClerkIdentity(
  clerkUserId: string,
  githubId: string | null,
) {
  const matches = await db.user.findMany({
    where: {
      OR: [{ clerkUserId }, ...(githubId ? [{ githubId }] : [])],
    },
    select: {
      id: true,
      email: true,
      active: true,
      clerkUserId: true,
      githubId: true,
    },
    take: 2,
  });
  return matchingClerkInvitation(matches, clerkUserId, githubId);
}

export async function localDemoIdentity(email: string) {
  return db.user.findFirst({
    where: { email, active: true },
    select: { id: true, email: true, name: true },
  });
}
