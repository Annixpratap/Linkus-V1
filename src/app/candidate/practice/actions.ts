"use server";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/session";
import { deletePractice, practiceReply } from "@/features/practice/service";

export async function reply(topic: string, answer: string, previous: string[], session?: string) {
  const user = await currentUser();
  try {
    const result = await practiceReply(user.id, { topic, answer, previous, session });
    if ("rating" in result && result.rating) revalidatePath("/candidate/practice");
    return result;
  } catch {
    return {
      error: "Unable to give feedback. Check your answer and try again.",
    } as const;
  }
}

export async function removePractice(form: FormData) {
  const user = await currentUser();
  await deletePractice(user.id, form.get("session"));
  revalidatePath("/candidate/practice");
}
