import { currentUser } from "@/lib/session";
import { closeOverdue, evaluationsFor } from "./data";
import WorkspaceTabs from "./workspace-tabs";

export default async function ProfessionalLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  await closeOverdue();
  const evaluations = (await evaluationsFor(user.id)).length;
  return (
    <>
      <WorkspaceTabs evaluations={evaluations} />
      {children}
    </>
  );
}
