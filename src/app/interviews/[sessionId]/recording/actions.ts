"use server";

import { currentUser } from "@/lib/session";
import {
  recordInterviewConsent,
  RECORDING_POLICY_VERSION,
} from "@/features/interviews/recording-consent";
import { AccessError } from "@/features/identity/service";
import { revalidatePath } from "next/cache";
import type { ActionState } from "@/app/actions";
import { ZodError } from "zod";

export async function saveRecordingPreference(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const user = await currentUser();
  const sessionId = String(form.get("sessionId") ?? "");
  const choice = form.get("decision");
  if (
    choice === "accept" &&
    form.get("policyVersion") !== RECORDING_POLICY_VERSION
  )
    return {
      kind: "error",
      message: "The recording terms changed. Reload to review them.",
    };
  if (choice !== "accept" && choice !== "decline")
    return { kind: "error", message: "Choose whether to allow recording." };
  try {
    await recordInterviewConsent(user.id, {
      sessionId,
      accepted: choice === "accept",
    });
    revalidatePath(`/interviews/${encodeURIComponent(sessionId)}/recording`);
    return {
      kind: "success",
      message:
        choice === "accept"
          ? "Preference saved. Both participants must agree before recording."
          : "Recording declined. Your interview can continue without capture.",
    };
  } catch (error) {
    if (error instanceof AccessError || error instanceof ZodError)
      return {
        kind: "error",
        message: "This preference cannot be saved for this interview.",
      };
    throw error;
  }
}
