import { requireRole } from "@/features/identity/service";
import { publishedEvaluation } from "@/features/recruiting/service";
import { db } from "@/lib/db";

// Sessions that still count as a booked professional interview.
const BOOKED_STATUSES = ["SCHEDULED", "IN_PROGRESS", "COMPLETED", "NO_SHOW_REVIEW", "REASSIGNMENT_REQUIRED"];

export type JourneyStepKey = "profile" | "practice" | "book" | "review" | "listed";
export type JourneyState = "done" | "current" | "waiting" | "not-yet";

export type JourneyStep = {
  key: JourneyStepKey;
  title: string;
  state: JourneyState;
  detail: string;
};

/**
 * Derives the candidate's progress towards being found by recruiters from
 * stored records only. Nothing is read from the client.
 */
export async function candidateJourney(userId: string) {
  await requireRole(userId, "CANDIDATE");
  const now = new Date();
  const [projects, practices, booked, upcoming, completed, reviewed, listings] = await db.$transaction([
    db.candidateProject.count({ where: { profileId: userId } }),
    db.practiceSession.count({ where: { userId, completedAt: { not: null }, expiresAt: { gt: now } } }),
    db.interviewSession.count({ where: { candidateId: userId, status: { in: BOOKED_STATUSES } } }),
    db.interviewSession.count({ where: { candidateId: userId, status: { in: ["SCHEDULED", "IN_PROGRESS", "REASSIGNMENT_REQUIRED"] } } }),
    db.interviewSession.count({ where: { candidateId: userId, status: "COMPLETED" } }),
    db.interviewEvaluation.count({
      where: {
        ...publishedEvaluation,
        score: { not: null },
        session: { ...publishedEvaluation.session, candidateId: userId, status: "COMPLETED" },
      },
    }),
    db.interviewEvaluationShare.findMany({
      where: {
        candidateId: userId,
        revokedAt: null,
        listedAt: { not: null },
        organization: { active: true },
        evaluation: publishedEvaluation,
      },
      select: { organizationId: true },
    }),
  ]);
  const companies = new Set(listings.map(({ organizationId }) => organizationId)).size;

  const done: Record<JourneyStepKey, boolean> = {
    profile: projects > 0,
    practice: practices > 0,
    book: booked > 0,
    review: reviewed > 0,
    listed: companies > 0,
  };
  const order: JourneyStepKey[] = ["profile", "practice", "book", "review", "listed"];
  const next = order.find((key) => !done[key]) ?? null;
  // Review happens after the interview; the candidate cannot act on it.
  const waitingForReview = next === "review" && completed > 0;
  const waitingForInterview = next === "review" && completed === 0 && upcoming > 0;

  const detail: Record<JourneyStepKey, string> = {
    profile: done.profile
      ? `${projects} ${projects === 1 ? "project" : "projects"} saved`
      : "Add one project you can talk about in depth",
    practice: done.practice
      ? "Mock interview saved privately"
      : "Rehearse privately. Practice never affects your score",
    book: done.book
      ? upcoming > 0 ? "Interview booked" : "Interview held"
      : "Reserve a 60-minute interview with a professional",
    review: done.review
      ? `${reviewed} scored ${reviewed === 1 ? "interview" : "interviews"} ready to list`
      : waitingForReview
        ? "Your interviewer is scoring your interview"
        : waitingForInterview
          ? "Scoring starts after your interview takes place"
          : "Your scored feedback appears after the interview",
    listed: done.listed
      ? `Listed with ${companies} ${companies === 1 ? "company" : "companies"}`
      : "Choose the companies that can find you",
  };
  const titles: Record<JourneyStepKey, string> = {
    profile: "Add a project to your profile",
    practice: "Practice a mock interview",
    book: "Book a professional interview",
    review: "Interview scored and reviewed",
    listed: "Listed with companies",
  };
  const steps: JourneyStep[] = order.map((key) => ({
    key,
    title: titles[key],
    detail: detail[key],
    state: done[key]
      ? "done"
      : key === next
        ? waitingForReview || waitingForInterview ? "waiting" : "current"
        : "not-yet",
  }));
  return { steps, next, waiting: waitingForReview || waitingForInterview, listedCompanies: companies };
}

/** Active report access for one of the candidate's own evaluations. */
export async function evaluationAccess(userId: string, evaluationId: string) {
  await requireRole(userId, "CANDIDATE");
  return db.interviewEvaluationShare.findMany({
    where: { candidateId: userId, evaluationId, revokedAt: null },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    take: 100,
    select: { id: true, displayName: true, listedAt: true, organization: { select: { name: true } } },
  });
}
