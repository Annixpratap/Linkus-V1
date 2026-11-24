import { currentUser } from "@/lib/session";
import { operateAttempt } from "@/features/assessments/service";
import { redirect } from "next/navigation";
import Quiz from "./quiz";
export default async function Attempt({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const u = await currentUser();
  const { id } = await params;
  const attempt = await operateAttempt(u.id, id, "read");
  if (attempt.resultId) redirect(`/results/${attempt.resultId}`);
  return <Quiz attempt={attempt} />;
}
