"use server";
import { currentUser } from "@/lib/session";
import { startAttempt } from "@/features/assessments/service";
import { setShare } from "@/features/results/service";
import { applyInterviewer } from "@/features/professionals/service";
import {
  createDraft,
  editDraftQuestion,
  publishVersion,
  reviewApplication,
  saveTopic,
  provisionEmployer,
  revokeMembership,
  saveDomain,
} from "@/features/administration/service";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
const str = (f: FormData, key: string) => String(f.get(key) ?? "");
export async function beginQuiz(form: FormData) {
  const u = await currentUser();
  const a = await startAttempt(u.id, str(form, "versionId"));
  redirect(`/candidate/attempts/${a.id}`);
}
export async function shareResult(form: FormData) {
  const u = await currentUser();
  await setShare(
    u.id,
    str(form, "resultId"),
    str(form, "organizationId"),
    str(form, "grant") === "true",
    str(form, "displayName"),
  );
  revalidatePath(`/results/${str(form, "resultId")}`);
}
export async function apply(form: FormData) {
  const u = await currentUser();
  await applyInterviewer(u.id, {
    domainId: str(form, "domainId"),
    years: Number(form.get("years")),
    profileUrl: str(form, "profileUrl"),
    references: str(form, "references"),
  });
  revalidatePath("/professional");
}
export async function review(form: FormData) {
  const u = await currentUser();
  await reviewApplication(
    u.id,
    str(form, "id"),
    str(form, "status"),
    str(form, "reason"),
  );
  revalidatePath("/admin");
}
export async function topic(form: FormData) {
  const u = await currentUser();
  await saveTopic(u.id, {
    id: str(form, "id") || undefined,
    domainId: str(form, "domainId"),
    title: str(form, "title"),
    description: str(form, "description"),
  });
  revalidatePath("/admin");
  revalidatePath("/candidate");
}
export async function draft(form: FormData) {
  const u = await currentUser();
  const v = await createDraft(u.id, {
    assessmentId: str(form, "assessmentId"),
    timeLimitMinutes: Number(form.get("minutes")),
    questions: JSON.parse(str(form, "questions")),
  });
  redirect(`/admin/versions/${v.id}`);
}
export async function editQuestion(form: FormData) {
  const u = await currentUser();
  const id = str(form, "versionId");
  await editDraftQuestion(u.id, id, Number(form.get("position")), {
    text: str(form, "text"),
    topic: str(form, "topic"),
    options: [0, 1, 2, 3].map((i) => str(form, `option${i}`)),
    correctIndex: Number(form.get("correctIndex")),
  });
  revalidatePath(`/admin/versions/${id}`);
}
export async function publish(form: FormData) {
  const u = await currentUser();
  await publishVersion(u.id, str(form, "id"));
  revalidatePath("/admin");
  redirect("/admin");
}
export async function provision(form: FormData) {
  const u = await currentUser();
  await provisionEmployer(
    u.id,
    str(form, "organization"),
    str(form, "email"),
    str(form, "name"),
  );
  revalidatePath("/admin");
}
export async function revokeMember(form: FormData) {
  const u = await currentUser();
  await revokeMembership(
    u.id,
    str(form, "memberId"),
    str(form, "organizationId"),
  );
  revalidatePath("/admin");
}
export async function domain(form: FormData) {
  const u = await currentUser();
  await saveDomain(u.id, {
    id: str(form, "id") || undefined,
    name: str(form, "name"),
    description: str(form, "description"),
  });
  revalidatePath("/admin/domains");
  revalidatePath("/candidate");
}
