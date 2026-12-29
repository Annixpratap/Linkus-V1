"use server";

import { currentUser } from "@/lib/session";
import { updateEvidence } from "@/features/recruiting/service";
import { publishListing } from "@/features/recruiting/discovery";
import { AccessError } from "@/features/identity/service";
import { startAttempt } from "@/features/assessments/service";
import { setShare } from "@/features/results/service";
import { answerPrivacyRequest, submitPrivacyRequest } from "@/features/privacy/service";
import { closeAccount, PrivacyOperationError } from "@/features/privacy/closure";
import { ResumeStorageError } from "@/features/candidate-profile/storage";
import { applyInterviewer } from "@/features/professionals/service";
import {
  removeCandidateResume as removeCandidateResumeService,
  saveCandidateProfile as saveCandidateProfileService,
  storeCandidateResume,
} from "@/features/candidate-profile/service";
import {
  bookInterview as bookInterviewService,
  cancelAvailability as cancelAvailabilityService,
  InterviewInputError,
  publishAvailability as publishAvailabilityService,
  cancelInterview as cancelInterviewService,
  rescheduleInterview as rescheduleInterviewService,
  startInterview as startInterviewService,
  completeInterview as completeInterviewService,
  reportInterviewNoShow as reportInterviewNoShowService,
  resolveInterviewNoShow as resolveInterviewNoShowService,
  reassignInterview as reassignInterviewService,
  cancelReassignmentRequired as cancelReassignmentRequiredService,
  setInterviewMeetingUrl as setInterviewMeetingUrlService,
} from "@/features/interviews/service";
import {
  createInterviewRubric as createInterviewRubricService,
  updateInterviewRubricDraft,
  createInterviewRubricRevision,
  publishInterviewRubric,
} from "@/features/interviews/rubrics";
import {
  submitInterviewEvaluation as submitInterviewEvaluationService,
  publishInterviewEvaluation as publishInterviewEvaluationService,
} from "@/features/interviews/evaluations";
import {
  correctInterviewEvaluation as correctInterviewEvaluationService,
  createCalibrationCase as createCalibrationCaseService,
  declareInterviewConflict as declareInterviewConflictService,
  resolveInterviewConflict as resolveInterviewConflictService,
  revokeInterviewGrant,
  setInterviewEvaluationShare as setInterviewEvaluationShareService,
  submitCalibrationReview as submitCalibrationReviewService,
} from "@/features/interviews/review";
import {
  createAssessment,
  createDraft,
  editDraftQuestion,
  publishVersion,
  recuseFromApplication,
  reviewApplication,
  saveTopic,
  provisionEmployer,
  revokeMembership,
  saveDomain,
  EmployerProvisioningError,
} from "@/features/administration/service";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";

export type ActionState = {
  kind: "idle" | "success" | "error";
  message: string;
};

const str = (form: FormData, key: string) => String(form.get(key) ?? "");

async function runAction(
  actionName: string,
  work: () => Promise<void>,
): Promise<ActionState> {
  try {
    await work();
    return { kind: "success", message: "Changes saved." };
  } catch (error) {
    if (error instanceof InterviewInputError) {
      return { kind: "error", message: error.message };
    }
    if (error instanceof ResumeStorageError) {
      return { kind: "error", message: "Résumé uploads are not available yet." };
    }
    if (error instanceof EmployerProvisioningError || error instanceof PrivacyOperationError) {
      return { kind: "error", message: error.message };
    }
    if (error instanceof ZodError) {
      return { kind: "error", message: error.issues[0]?.message ?? "Check the submitted values." };
    }
    if (error instanceof AccessError) {
      return { kind: "error", message: "This item is unavailable or you no longer have access." };
    }
    if (error instanceof Error && error.message === "QUESTION_JSON_INVALID") {
      return { kind: "error", message: "Question JSON is not valid. Correct the JSON and submit again." };
    }
    if (error instanceof Error && error.message === "ASSESSMENT_EXISTS") {
      return { kind: "error", message: "This domain already has a quiz with that title." };
    }
    if (error instanceof Error && error.message === "RESUME_FILE_INVALID") {
      return { kind: "error", message: "Choose a valid PDF résumé smaller than 5 MB." };
    }
    if (error instanceof Error && error.message === "APPLICATION_EXISTS") {
      return { kind: "error", message: "You already have an application for this domain." };
    }

    const code =
      error && typeof error === "object" && "code" in error
        ? String(error.code)
        : "";
    if (code === "P2002") {
      return {
        kind: "error",
        message: "This record already exists. Check the current list and try again.",
      };
    }
    if (error instanceof Error && error.message === "Only drafts can be edited") {
      return { kind: "error", message: "This version is no longer a draft." };
    }
    if (
      error instanceof Error &&
      error.message === "Publication requires ten equal-point questions with four options and one key each"
    ) {
      return {
        kind: "error",
        message: "Publication requires ten questions, each with four options and one answer key.",
      };
    }

    // Keep operational logs useful without logging form values or private evidence.
    console.error("[form-action] unexpected failure", {
      action: actionName,
      errorName: error instanceof Error ? error.name : "UnknownError",
      code,
    });
    return {
      kind: "error",
      message: "We could not save these changes. Your entries are still here; please try again.",
    };
  }
}

async function runAuthenticatedAction(
  actionName: string,
  work: (userId: string) => Promise<void>,
) {
  // Authentication redirects must remain outside the catch boundary.
  const user = await currentUser();
  return runAction(actionName, () => work(user.id));
}

type PreviousState = ActionState;

export async function listInterview(_state:PreviousState,form:FormData){
  const result=await runAuthenticatedAction("listInterview",userId=>publishListing(userId,{
    evaluationId:str(form,"evaluationId"),companies:form.getAll("company"),
    name:str(form,"name"),headline:str(form,"headline"),project:str(form,"project"),
    quote:str(form,"quote"),quizzes:form.has("quizzes"),transcript:form.has("transcript"),consent:form.get("consent")==="on",
  }));
  if(result.kind==="success"){
    revalidatePath("/candidate/visibility");
    revalidatePath("/candidate", "layout");
    revalidatePath("/employer");
    return {...result,message:"Profile listed for the selected companies."};
  }
  return result;
}

export async function changeEvidence(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("changeEvidence", userId =>
    updateEvidence(userId, {
      kind: str(form,"kind"), grant: str(form,"grant"), operation: str(form,"operation"),
    }));
  if (result.kind === "success") {
    revalidatePath("/employer");
    revalidatePath("/candidate", "layout");
  }
  return result;
}

// Opening a profile starts the review timer once; repeats and races are no-ops.
export async function startEvidenceReview(kind: string, grant: string) {
  await runAuthenticatedAction("startEvidenceReview", userId =>
    updateEvidence(userId, { kind, grant, operation: "start" }));
}

export async function submitDataRequest(_state: PreviousState, form: FormData) {
  let created = false;
  const result = await runAuthenticatedAction("submitDataRequest", async (userId) => {
    const outcome = await submitPrivacyRequest(userId, {
      kind: str(form, "kind"),
      details: str(form, "details"),
    });
    created = outcome.created;
  });
  if (result.kind === "success") revalidatePath("/account/privacy");
  return {
    ...result,
    message:
      result.kind === "success"
        ? created
          ? "Your request is recorded as open. This does not change your account or assessment results."
          : "An open request of this type already exists. New details were not added; review the original request below."
        : result.message,
  };
}

export async function answerDataRequest(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("answerDataRequest", (userId) =>
    answerPrivacyRequest(userId, str(form, "id"), {
      outcome: str(form, "outcome"),
      response: str(form, "response"),
    }),
  );
  if (result.kind === "success") revalidatePath("/admin/privacy");
  return { ...result, message: result.kind === "success" ? "Answer saved. The requester can now see it." : result.message };
}

export async function closeRequestedAccount(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("closeRequestedAccount", (userId) =>
    closeAccount(userId, str(form, "id"), str(form, "confirmEmail")),
  );
  if (result.kind === "success") revalidatePath("/admin/privacy");
  return result;
}

export async function beginQuiz(_state: PreviousState, form: FormData) {
  let attemptId: string | undefined;
  const result = await runAuthenticatedAction("beginQuiz", async (userId) => {
    const attempt = await startAttempt(userId, str(form, "versionId"));
    attemptId = attempt.id;
  });
  if (result.kind === "error") return result;
  redirect(`/candidate/attempts/${attemptId}`);
}

export async function shareResult(_state: PreviousState, form: FormData) {
  const resultId = str(form, "resultId");
  const result = await runAuthenticatedAction("shareResult", async (userId) => {
    const decision = str(form, "grant");
    if (decision !== "true" && decision !== "false") throw new InterviewInputError("Choose a sharing action.");
    await setShare(
      userId,
      resultId,
      str(form, "organizationId"),
      decision === "true"
        ? { grant: true, displayName: str(form, "displayName") }
        : { grant: false, grantId: str(form, "grantId") },
    );
  });
  if (result.kind === "success") {
    revalidatePath(`/results/${resultId}`);
    revalidatePath("/employer");
    revalidatePath("/candidate", "layout");
  }
  return {
    ...result,
    message:
      result.kind === "success"
        ? str(form, "grant") === "true"
          ? "Result shared with this organization."
          : "Access revoked for this organization."
        : result.message,
  };
}

export async function apply(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("apply", async (userId) => {
    await applyInterviewer(userId, {
      domainId: str(form, "domainId"),
      years: Number(form.get("years")),
      profileUrl: str(form, "profileUrl"),
      references: str(form, "references"),
    });
  });
  if (result.kind === "success") revalidatePath("/professional", "layout");
  return {
    ...result,
    message:
      result.kind === "success"
        ? "Application submitted for administrator review."
        : result.message,
  };
}

export async function saveCandidateProfile(_state: PreviousState, form: FormData) {
  const titles = form.getAll("projectTitle").map(String);
  const descriptions = form.getAll("projectDescription").map(String);
  const urls = form.getAll("projectUrl").map(String);
  const count = Math.max(titles.length, descriptions.length, urls.length);
  const projects = Array.from({ length: count }, (_, index) => ({
    title: titles[index] ?? "",
    description: descriptions[index] ?? "",
    projectUrl: urls[index] ?? "",
  })).filter((project) => project.title.trim() || project.description.trim() || project.projectUrl.trim());
  const rawYear = str(form, "graduationYear").trim();
  const result = await runAuthenticatedAction("saveCandidateProfile", async (userId) => {
    await saveCandidateProfileService(userId, {
      displayName: str(form, "displayName"),
      headline: str(form, "headline"),
      summary: str(form, "summary"),
      institution: str(form, "institution"),
      degree: str(form, "degree"),
      graduationYear: rawYear ? Number(rawYear) : null,
      portfolioUrl: str(form, "portfolioUrl"),
      githubUrl: str(form, "githubUrl"),
      projects,
    });
  });
  if (result.kind === "success") {
    revalidatePath("/candidate/profile");
    revalidatePath("/candidate/practice/project");
    revalidatePath("/professional", "layout");
  }
  return { ...result, message: result.kind === "success" ? "Profile saved." : result.message };
}

export async function uploadCandidateResume(_state: PreviousState, form: FormData) {
  const file = form.get("resume");
  const result = await runAuthenticatedAction("uploadCandidateResume", async (userId) => {
    if (!(file instanceof File)) throw new Error("RESUME_FILE_INVALID");
    await storeCandidateResume(userId, file);
  });
  if (result.kind === "success") {
    revalidatePath("/candidate/profile");
    revalidatePath("/professional", "layout");
  }
  return result;
}

export async function removeCandidateResume(_state: PreviousState, _form: FormData) {
  void _state;
  void _form;
  const result = await runAuthenticatedAction("removeCandidateResume", removeCandidateResumeService);
  if (result.kind === "success") {
    revalidatePath("/candidate/profile");
    revalidatePath("/professional", "layout");
  }
  return { ...result, message: result.kind === "success" ? "Résumé removed." : result.message };
}

export async function publishAvailability(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("publishAvailability", async (userId) => {
    await publishAvailabilityService(userId, {
      domainId: str(form, "domainId"),
      localStartsAt: str(form, "localStartsAt"),
      timeZone: str(form, "timeZone"),
    });
  });
  if (result.kind === "success") {
    revalidatePath("/professional", "layout");
    revalidatePath("/candidate", "layout");
  }
  return {
    ...result,
    message: result.kind === "success" ? "Availability published." : result.message,
  };
}

export async function cancelAvailability(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("cancelAvailability", async (userId) => {
    await cancelAvailabilityService(userId, str(form, "availabilityId"));
  });
  if (result.kind === "success") {
    revalidatePath("/professional", "layout");
    revalidatePath("/candidate", "layout");
  }
  return {
    ...result,
    message: result.kind === "success" ? "Availability cancelled." : result.message,
  };
}

export async function bookInterview(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("bookInterview", async (userId) => {
    await bookInterviewService(userId, str(form, "availabilityId"));
  });
  if (result.kind === "success") {
    revalidatePath("/candidate", "layout");
    revalidatePath("/professional", "layout");
    // The reserved slot leaves the list, so confirm on the workspace instead.
    redirect("/candidate/interviews?booked=1#your-interviews");
  }
  return result;
}

export async function cancelInterview(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("cancelInterview", async (userId) => {
    await cancelInterviewService(userId, str(form, "sessionId"));
  });
  if (result.kind === "success") {
    revalidatePath("/candidate", "layout");
    revalidatePath("/professional", "layout");
  }
  return { ...result, message: result.kind === "success" ? "Interview cancelled." : result.message };
}

export async function rescheduleInterview(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("rescheduleInterview", async (userId) => {
    await rescheduleInterviewService(userId, str(form, "sessionId"), str(form, "availabilityId"));
  });
  if (result.kind === "success") {
    revalidatePath("/candidate", "layout");
    revalidatePath("/professional", "layout");
  }
  return { ...result, message: result.kind === "success" ? "Interview rescheduled." : result.message };
}

export async function startInterview(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("startInterview", async (userId) => {
    await startInterviewService(userId, str(form, "sessionId"));
  });
  if (result.kind === "success") revalidatePath("/professional", "layout");
  return { ...result, message: result.kind === "success" ? "Interview marked in progress." : result.message };
}

export async function completeInterview(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("completeInterview", async (userId) => {
    await completeInterviewService(userId, str(form, "sessionId"));
  });
  if (result.kind === "success") revalidatePath("/professional", "layout");
  return { ...result, message: result.kind === "success" ? "Interview marked complete." : result.message };
}

export async function reportInterviewNoShow(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("reportInterviewNoShow", async (userId) => {
    await reportInterviewNoShowService(userId, str(form, "sessionId"));
  });
  if (result.kind === "success") {
    revalidatePath("/candidate", "layout");
    revalidatePath("/professional", "layout");
  }
  return { ...result, message: result.kind === "success" ? "No-show sent for operator review." : result.message };
}

export async function resolveInterviewNoShow(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("resolveInterviewNoShow", async (userId) => {
    await resolveInterviewNoShowService(userId, str(form, "sessionId"), str(form, "outcome"));
  });
  if (result.kind === "success") revalidatePath("/admin");
  return { ...result, message: result.kind === "success" ? "No-show review recorded." : result.message };
}

export async function reassignInterview(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("reassignInterview", async (userId) => {
    await reassignInterviewService(userId, str(form, "sessionId"), str(form, "availabilityId"));
  });
  if (result.kind === "success") {
    revalidatePath("/admin");
    revalidatePath("/candidate", "layout");
    revalidatePath("/professional", "layout");
    revalidatePath("/employer");
  }
  return { ...result, message: result.kind === "success" ? "Interview reassigned." : result.message };
}

export async function cancelReassignmentRequired(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("cancelReassignmentRequired", async (userId) => {
    await cancelReassignmentRequiredService(userId, str(form, "sessionId"));
  });
  if (result.kind === "success") {
    revalidatePath("/admin");
    revalidatePath("/candidate", "layout");
    revalidatePath("/professional", "layout");
    revalidatePath("/employer");
  }
  return { ...result, message: result.kind === "success" ? "Interview cancelled." : result.message };
}

export async function setInterviewMeetingUrl(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("setInterviewMeetingUrl", async (userId) => {
    await setInterviewMeetingUrlService(userId, str(form, "sessionId"), str(form, "meetingUrl"));
  });
  if (result.kind === "success") {
    revalidatePath("/candidate", "layout");
    revalidatePath("/professional", "layout");
  }
  return { ...result, message: result.kind === "success" ? "Meeting link saved for both participants." : result.message };
}

function jsonField(form: FormData, key: string) {
  try {
    return JSON.parse(str(form, key)) as unknown;
  } catch {
    throw new InterviewInputError("Criteria JSON is invalid.");
  }
}

export async function createRubric(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("createRubric", async (userId) => {
    await createInterviewRubricService(userId, str(form, "domainId"), str(form, "title"), jsonField(form, "criteria"));
  });
  if (result.kind === "success") revalidatePath("/admin");
  return { ...result, message: result.kind === "success" ? "Draft rubric created." : result.message };
}

export async function updateRubricDraft(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("updateRubricDraft", async (userId) => {
    await updateInterviewRubricDraft(userId, str(form, "versionId"), jsonField(form, "criteria"));
  });
  if (result.kind === "success") revalidatePath("/admin");
  return { ...result, message: result.kind === "success" ? "Draft rubric updated." : result.message };
}

export async function createRubricRevision(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("createRubricRevision", async (userId) => {
    await createInterviewRubricRevision(userId, str(form, "rubricId"));
  });
  if (result.kind === "success") revalidatePath("/admin");
  return { ...result, message: result.kind === "success" ? "New draft rubric version created." : result.message };
}

export async function publishRubric(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("publishRubric", async (userId) => {
    await publishInterviewRubric(userId, str(form, "versionId"));
  });
  if (result.kind === "success") revalidatePath("/admin");
  return { ...result, message: result.kind === "success" ? "Rubric version published." : result.message };
}

export async function submitInterviewEvaluation(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("submitInterviewEvaluation", async (userId) => {
    const criterionIds = form.getAll("criterionId").map(String);
    if (!criterionIds.length) throw new InterviewInputError("This rubric has no criteria.");
    const ratings = criterionIds.map((criterionId) => {
      const rawRating = str(form, `rating:${criterionId}`).trim();
      if (!/^[0-4]$/.test(rawRating)) throw new InterviewInputError("Choose a 0–4 rating for every criterion.");
      return {
        criterionId,
        rating: Number(rawRating),
        observation: str(form, `observation:${criterionId}`),
      };
    });
    await submitInterviewEvaluationService(userId, str(form, "sessionId"), str(form, "rubricVersionId"), ratings);
  });
  if (result.kind === "success") {
    revalidatePath("/professional", "layout");
    revalidatePath("/admin");
  }
  return { ...result, message: result.kind === "success" ? "Evaluation submitted privately for administrator review." : result.message };
}

export async function publishEvaluation(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("publishEvaluation", async (userId) => {
    await publishInterviewEvaluationService(userId, str(form, "evaluationId"));
  });
  if (result.kind === "success") {
    revalidatePath("/admin");
    revalidatePath("/candidate", "layout");
    revalidatePath("/professional", "layout");
    revalidatePath("/employer");
  }
  return { ...result, message: result.kind === "success" ? "Evaluation published to the candidate." : result.message };
}

export async function declareInterviewConflict(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("declareInterviewConflict", async (userId) => {
    await declareInterviewConflictService(userId, str(form, "sessionId"), str(form, "explanation"));
  });
  if (result.kind === "success") { revalidatePath("/professional", "layout"); revalidatePath("/admin"); }
  return { ...result, message: result.kind === "success" ? "Private declaration sent for operator review." : result.message };
}

export async function resolveInterviewConflict(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("resolveInterviewConflict", async (userId) => {
    const disposition = str(form, "disposition");
    if (disposition !== "CLEARED" && disposition !== "RECUSED") throw new InterviewInputError("Choose a conflict disposition.");
    await resolveInterviewConflictService(userId, str(form, "conflictId"), disposition, str(form, "reviewNote"));
  });
  if (result.kind === "success") { revalidatePath("/admin"); revalidatePath("/candidate", "layout"); revalidatePath("/professional", "layout"); revalidatePath("/employer"); }
  return { ...result, message: result.kind === "success" ? "Conflict decision recorded." : result.message };
}

export async function correctInterviewEvaluation(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("correctInterviewEvaluation", async (userId) => {
    const criterionIds = form.getAll("criterionId").map(String);
    const ratings = criterionIds.map((criterionId) => {
      const raw = str(form, `rating:${criterionId}`).trim();
      if (!/^[0-4]$/.test(raw)) throw new InterviewInputError("Choose a 0–4 rating for every criterion.");
      return { criterionId, rating: Number(raw), observation: str(form, `observation:${criterionId}`) };
    });
    await correctInterviewEvaluationService(userId, str(form, "evaluationId"), str(form, "correctionReason"), ratings);
  });
  if (result.kind === "success") revalidatePath("/admin");
  return { ...result, message: result.kind === "success" ? "A new evaluation revision is awaiting publication." : result.message };
}

export async function setInterviewEvaluationShare(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("setInterviewEvaluationShare", async (userId) => {
    const decision = str(form, "grant");
    if (decision === "false") return revokeInterviewGrant(userId, str(form, "grantId"));
    if (decision !== "true") throw new InterviewInputError("Choose a sharing action.");
    await setInterviewEvaluationShareService(userId, str(form, "evaluationId"), str(form, "organizationId"), str(form, "displayName"));
  });
  if (result.kind === "success") { revalidatePath("/candidate", "layout"); revalidatePath("/candidate/visibility"); revalidatePath("/employer"); }
  return { ...result, message: result.kind === "success" ? "Sharing updated." : result.message };
}

export async function createCalibrationCase(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("createCalibrationCase", async (userId) => {
    await createCalibrationCaseService(userId, str(form, "rubricVersionId"), str(form, "title"), str(form, "scenario"));
  });
  if (result.kind === "success") { revalidatePath("/admin"); revalidatePath("/professional", "layout"); }
  return { ...result, message: result.kind === "success" ? "Calibration case is ready for independent review." : result.message };
}

export async function submitCalibrationReview(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("submitCalibrationReview", async (userId) => {
    const criterionIds = form.getAll("criterionId").map(String);
    const ratings = criterionIds.map((criterionId) => {
      const raw = str(form, `rating:${criterionId}`).trim();
      if (!/^[0-4]$/.test(raw)) throw new InterviewInputError("Choose a 0–4 rating for every criterion.");
      return { criterionId, rating: Number(raw) };
    });
    await submitCalibrationReviewService(userId, str(form, "caseId"), ratings);
  });
  if (result.kind === "success") { revalidatePath("/professional", "layout"); revalidatePath("/admin"); }
  return { ...result, message: result.kind === "success" ? "Calibration rating submitted privately." : result.message };
}

export async function review(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("review", async (userId) => {
    await reviewApplication(
      userId,
      str(form, "id"),
      str(form, "status"),
      str(form, "reason"),
    );
  });
  if (result.kind === "success") revalidatePath("/admin");
  return {
    ...result,
    message:
      result.kind === "success"
        ? `Application ${str(form, "status").toLowerCase()}.`
        : result.message,
  };
}

export async function recuse(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("recuse", (userId) =>
    recuseFromApplication(userId, str(form, "id"), str(form, "reason")),
  );
  if (result.kind === "success") revalidatePath("/admin");
  return result;
}

export async function topic(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("topic", async (userId) => {
    await saveTopic(userId, {
      id: str(form, "id") || undefined,
      domainId: str(form, "domainId"),
      title: str(form, "title"),
      description: str(form, "description"),
    });
  });
  if (result.kind === "success") {
    revalidatePath("/admin");
    revalidatePath("/candidate", "layout");
  }
  return { ...result, message: result.kind === "success" ? "Topic saved." : result.message };
}

function questionJson(form: FormData): unknown {
  try {
    return JSON.parse(str(form, "questions"));
  } catch {
    throw new Error("QUESTION_JSON_INVALID");
  }
}

export async function newQuiz(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("newQuiz", async (userId) => {
    await createAssessment(userId, {
      domainId: str(form, "domainId"),
      title: str(form, "title"),
      level: str(form, "level"),
      timeLimitMinutes: Number(form.get("minutes")),
      questions: questionJson(form),
    });
  });
  if (result.kind === "success") revalidatePath("/admin");
  return {
    ...result,
    message: result.kind === "success" ? "Quiz created as a draft. Review its questions before publishing." : result.message,
  };
}

export async function draft(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("draft", async (userId) => {
    await createDraft(userId, {
      assessmentId: str(form, "assessmentId"),
      timeLimitMinutes: Number(form.get("minutes")),
      questions: questionJson(form),
    });
  });
  if (result.kind === "success") revalidatePath("/admin");
  return {
    ...result,
    message: result.kind === "success" ? "Draft created. Review its questions before publishing." : result.message,
  };
}

export async function editQuestion(_state: PreviousState, form: FormData) {
  const versionId = str(form, "versionId");
  const result = await runAuthenticatedAction("editQuestion", async (userId) => {
    await editDraftQuestion(userId, versionId, Number(form.get("position")), {
      text: str(form, "text"),
      topic: str(form, "topic"),
      options: [0, 1, 2, 3].map((i) => str(form, `option${i}`)),
      correctIndex: Number(form.get("correctIndex")),
    });
  });
  if (result.kind === "success") revalidatePath(`/admin/versions/${versionId}`);
  return { ...result, message: result.kind === "success" ? "Question saved." : result.message };
}

export async function publish(_state: PreviousState, form: FormData) {
  const id = str(form, "id");
  const result = await runAuthenticatedAction("publish", async (userId) => {
    await publishVersion(userId, id);
  });
  if (result.kind === "success") {
    revalidatePath("/admin");
    revalidatePath(`/admin/versions/${id}`);
  }
  return {
    ...result,
    message: result.kind === "success" ? "Assessment version published." : result.message,
  };
}

export async function provision(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("provision", async (userId) => {
    await provisionEmployer(
      userId,
      str(form, "organization"),
      str(form, "email"),
    );
  });
  if (result.kind === "success") revalidatePath("/admin");
  return {
    ...result,
    message: result.kind === "success" ? "Employer access provisioned." : result.message,
  };
}

export async function revokeMember(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("revokeMember", async (userId) => {
    await revokeMembership(userId, str(form, "memberId"), str(form, "organizationId"));
  });
  if (result.kind === "success") revalidatePath("/admin");
  return {
    ...result,
    message: result.kind === "success" ? "Membership revoked." : result.message,
  };
}

export async function domain(_state: PreviousState, form: FormData) {
  const result = await runAuthenticatedAction("domain", async (userId) => {
    await saveDomain(userId, {
      id: str(form, "id") || undefined,
      name: str(form, "name"),
      description: str(form, "description"),
    });
  });
  if (result.kind === "success") {
    revalidatePath("/admin/domains");
    revalidatePath("/candidate", "layout");
  }
  return { ...result, message: result.kind === "success" ? "Domain saved." : result.message };
}
