import { currentUser } from "@/lib/session";
import { redirect } from "next/navigation";

export default async function WorkspaceEntry() {
  const user = await currentUser();
  const roles = new Set(user.roles.map((role) => role.role));

  if (roles.has("ADMIN")) redirect("/admin");
  if (roles.has("EMPLOYER")) redirect("/employer");
  if (roles.has("CANDIDATE")) redirect("/candidate");

  redirect("/login?error=workspace");
}
