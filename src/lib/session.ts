import { auth as demoAuth, demoEnabled } from "@/auth";
import { auth as clerkAuth, clerkClient } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { invitedClerkIdentity } from "@/features/identity/authentication";
import { linkedGitHubId } from "@/features/identity/clerk";
import { AccessError, actor } from "@/features/identity/service";
import { clerkConfigured } from "@/lib/clerk-config";
import { cache } from "react";

const authenticatedActor = cache(async function authenticatedActor() {
  if (clerkConfigured) {
    const { userId } = await clerkAuth();
    if (!userId) return null;
    const client = await clerkClient();
    const clerkUser = await client.users.getUser(userId);
    const githubId = linkedGitHubId(clerkUser.externalAccounts);
    if (
      clerkUser.externalAccounts.some(
        (account) =>
          account.provider === "github" || account.provider === "oauth_github",
      ) &&
      !githubId
    )
      throw new AccessError();
    const invited = await invitedClerkIdentity(userId, githubId);
    if (!invited) throw new AccessError();
    return { user: await actor(invited.id), source: "clerk" as const };
  }

  if (!demoEnabled) return null;
  const session = await demoAuth();
  if (!session?.user?.id) return null;
  return { user: await actor(session.user.id), source: "demo" as const };
});

export async function currentUser() {
  try {
    const identity = await authenticatedActor();
    if (identity) return identity.user;
  } catch (error) {
    if (!(error instanceof AccessError)) throw error;
    redirect("/login?error=access");
  }
  redirect("/login");
}

export async function optionalSessionActor() {
  try {
    return await authenticatedActor();
  } catch (error) {
    if (error instanceof AccessError) return null;
    throw error;
  }
}

export async function optionalActor() {
  return (await optionalSessionActor())?.user ?? null;
}
