import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { actor } from "@/features/identity/service";
export async function currentUser() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return actor(session.user.id);
}
