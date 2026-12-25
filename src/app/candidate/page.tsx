import { closeOverdueInterviews } from "@/features/interviews/auto-close";
import { currentUser } from "@/lib/session";
import { quizFeedback } from "@/features/assessments/feedback";
import { catalog, catalogCount } from "@/features/catalog/service";
import { candidateDashboard } from "@/features/assessments/service";
import { candidateAvailability, candidateSessions } from "@/features/interviews/service";
import Link from "next/link";
import CatalogExplorer from "./catalog-explorer";
import CandidatePaginationLink from "./pagination-link";
import InterviewBooking from "./interview-booking";
import InterviewSessions from "../interview-sessions";
import InterviewFeedback from "./interview-feedback";
import { contactInbox } from "@/features/recruiting/service";
import { candidatePublishedInterviewEvaluations } from "@/features/interviews/evaluations";
import { candidateInterviewSharing } from "@/features/interviews/review";
import { candidateJourney, type JourneyState, type JourneyStepKey } from "@/features/candidate-profile/journey";
import { ActionForm, ActionSubmit } from "@/app/action-form";
import { changeEvidence } from "@/app/actions";
import styles from "./journey.module.css";

// The most recent items stay visible; older ones sit behind a disclosure.
const VISIBLE_REQUESTS = 5;
const VISIBLE_ATTEMPTS = 5;

const STATE_LABEL: Record<JourneyState, string> = {
  done: "Done",
  current: "Next step",
  waiting: "In progress",
  "not-yet": "Not yet",
};

const NEXT_ACTION: Record<JourneyStepKey, { href: string; label: string; why: string }> = {
  profile: {
    href: "/candidate/profile",
    label: "Add a project",
    why: "Your interview starts from a project you built, so add the one you know best.",
  },
  practice: {
    href: "/candidate/practice",
    label: "Practice a mock interview",
    why: "A private, three-question rehearsal helps you explain your decisions before a scored interview.",
  },
  book: {
    href: "#book",
    label: "Find an interview time",
    why: "A professional scores your interview. That score is what companies see on their leaderboards.",
  },
  review: {
    href: "#your-interviews",
    label: "See your interviews",
    why: "Your feedback and score appear here once your interview has been scored and checked.",
  },
  listed: {
    href: "/candidate/visibility",
    label: "Choose companies",
    why: "Your interview is scored. Pick the companies whose recruiters can find you.",
  },
};

// The inbox title carries internal identifiers; show the candidate what the request is about.
function requestSubject(kind: string, title: string) {
  if (kind === "quiz") return `${title.replace(/ v\d+$/, "")} quiz report`;
  const match = /^(.*) interview · (.*) · revision \d+$/.exec(title);
  if (!match) return title;
  const date = new Date(match[2]);
  const when = Number.isFinite(date.getTime())
    ? date.toLocaleDateString("en-GB", { timeZone: "UTC" })
    : match[2];
  return `${match[1]} interview report · ${when}`;
}

type ContactRequest = Awaited<ReturnType<typeof contactInbox>>["requests"][number];

function RequestRow({ request }: { request: ContactRequest }) {
  const subject = requestSubject(request.kind, request.title);
  return (
    <li className={styles.request}>
      <div>
        <p>
          <strong>{request.company}</strong>
        </p>
        <p className="small muted">
          About your {subject} ·{" "}
          {request.status === "REQUESTED"
            ? "Waiting for your reply"
            : "You said you are interested"}
        </p>
      </div>
      <ActionForm action={changeEvidence}>
        <input type="hidden" name="grant" value={request.grant} />
        <input type="hidden" name="kind" value={request.kind} />
        {request.status === "REQUESTED" ? (
          <>
            <ActionSubmit
              name="operation"
              value="accept"
              pendingLabel="Sending…"
              ariaLabel={`Interested · ${request.company} · ${subject}`}
            >
              Interested
            </ActionSubmit>
            <ActionSubmit
              className="secondary"
              name="operation"
              value="decline"
              pendingLabel="Sending…"
              ariaLabel={`Decline · ${request.company} · ${subject}`}
            >
              Decline
            </ActionSubmit>
          </>
        ) : (
          <ActionSubmit
            className="secondary"
            name="operation"
            value="withdraw"
            pendingLabel="Withdrawing…"
            ariaLabel={`Withdraw interest · ${request.company} · ${subject}`}
          >
            Withdraw interest
          </ActionSubmit>
        )}
      </ActionForm>
    </li>
  );
}

export default async function Candidate({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; domain?: string; q?: string; tracksPage?: string; contactsPage?:string; permissionsPage?:string; booked?: string }>;
}) {
  const user = await currentUser();
  const params = await searchParams;
  const page = Math.max(
    1,
    Math.min(10000, Math.floor(Number(params.page) || 1)),
  );
  const tracksPage = Math.max(1, Math.min(10000, Math.floor(Number(params.tracksPage) || 1)));
  const contactsPage = Math.max(1, Math.min(10000, Math.floor(Number(params.contactsPage) || 1)));
  // Close overdue interviews once before the parallel reads below.
  await closeOverdueInterviews();
  const [domains, totalTracks, availableSlots, sessions, interviewFeedback, interviewSharing, {requests,hasMore}, journey] = await Promise.all([
    catalog(tracksPage),
    catalogCount(),
    candidateAvailability(user.id),
    candidateSessions(user.id),
    candidatePublishedInterviewEvaluations(user.id),
    candidateInterviewSharing(user.id, Math.max(1, Math.min(10000, Math.floor(Number(params.permissionsPage) || 1)))),
    contactInbox(user.id,contactsPage),
    candidateJourney(user.id),
  ]);
  const versionIds = domains.flatMap((d) =>
    d.assessments.flatMap((a) => a.versions.map((v) => v.id)),
  );
  const { attempts, completedCount, inProgressCount, attemptStatuses } =
    await candidateDashboard(user.id, page, versionIds);
  const totalAttempts = completedCount + inProgressCount;
  const stepsDone = journey.steps.filter((step) => step.state === "done").length;
  const next = journey.next ? NEXT_ACTION[journey.next] : null;
  const recentAttempts = attempts.slice(0, VISIBLE_ATTEMPTS);
  const olderAttempts = attempts.slice(VISIBLE_ATTEMPTS);
  const recentRequests = requests.slice(0, VISIBLE_REQUESTS);
  const moreRequests = requests.slice(VISIBLE_REQUESTS);

  const attemptItem = (a: (typeof attempts)[number]) => (
    <div className="divider" key={a.id}>
      <div className="row" style={{ marginBottom: 4 }}>
        <span className="small muted">
          {a.version.assessment.domain.name}
        </span>
        <span
          className={`badge ${a.result ? "badge-brand" : "badge-warning"}`}
          style={{ margin: 0 }}
        >
          {a.result
            ? quizFeedback(a.result.points, a.result.maxPoints, {}).label
            : "In progress"}
        </span>
      </div>
      <h4 style={{ fontSize: "0.95rem" }}>
        {a.version.assessment.title}
      </h4>
      <p className="small muted" style={{ marginBottom: 8 }}>
        Version {a.version.number}
      </p>
      {a.result && (
        <p className="small muted">
          {new Date(a.result.sharingExpiresAt).getTime() > Date.now()
            ? `You can share this result with companies until ${new Date(a.result.sharingExpiresAt).toLocaleDateString("en-GB", { timeZone: "UTC" })} UTC.`
            : "Past result · companies can no longer view it."}
        </p>
      )}
      {a.result ? (
        <Link
          className="small"
          style={{ fontWeight: 600 }}
          href={`/results/${a.result.id}`}
          aria-label={`View result · ${a.result.points}/${a.result.maxPoints} points · ${a.version.assessment.title} · edition ${a.version.number}`}
        >
          View result · {a.result.points}/{a.result.maxPoints} points →
        </Link>
      ) : (
        <Link
          className="small"
          style={{ fontWeight: 600 }}
          href={`/candidate/attempts/${a.id}`}
          aria-label={`Resume saved attempt · ${a.version.assessment.title} · edition ${a.version.number}`}
        >
          Resume saved attempt →
        </Link>
      )}
    </div>
  );

  return (
    <>
      <section className={`hero-panel ${styles.hero}`} aria-label="Next step">
        <div>
          <p className="eyebrow">Candidate workspace</p>
          <h1>Show hiring teams what you can do, {user.name.split(" ")[0]}.</h1>
          <p className="lead">
            Bring a project to a professional interview. Once your score is
            reviewed, choose which companies can find you on their domain
            leaderboard.
          </p>
          <div className={styles.next}>
            {next ? (
              journey.waiting && journey.next === "review" ? (
                <>
                  <p>
                    Nothing to do right now. Your interviewer scores the interview
                    and your feedback appears below once it is checked. You can
                    keep practicing in the meantime.
                  </p>
                  <Link className="button accent" href="/candidate/practice">Practice privately</Link>
                </>
              ) : (
                <>
                  <Link className="button accent" href={next.href}>{next.label}</Link>
                  <p>{next.why}</p>
                </>
              )
            ) : (
              <>
                <Link className="button accent" href="/candidate/visibility">Manage where you are listed</Link>
                <p>
                  You are listed with {journey.listedCompanies} {journey.listedCompanies === 1 ? "company" : "companies"}. Contact requests from recruiters appear at the top of this page.
                </p>
              </>
            )}
          </div>
        </div>
        <div className={styles.dial} aria-hidden="true">
          <svg viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="50" pathLength="100" />
            {stepsDone > 0 && (
              <circle cx="60" cy="60" r="50" pathLength="100"
                strokeDasharray={`${(stepsDone / journey.steps.length) * 100} 100`} />
            )}
          </svg>
          <span><strong>{stepsDone}/{journey.steps.length}</strong>steps done</span>
        </div>
      </section>
      <nav className="candidate-path" aria-label="Workspace sections">
        <a href="#journey">Your progress</a>
        <a href="#your-interviews">Your interviews</a>
        <a href="#book">Interview times</a>
        <a href="#interview-feedback">Feedback</a>
        <a href="#quizzes">Quizzes</a>
      </nav>

      {(requests.length > 0 || contactsPage>1) && <section id="contact-requests" className={styles.contact} aria-labelledby="contact-requests-heading">
        <h2 id="contact-requests-heading">Recruiters want to hear from you</h2>
        <p>
          A company asked whether you are interested in a role. They only see
          your answer. No email, profile or résumé is sent. You can withdraw
          your interest while they still have your report.
        </p>
        <ul className={styles.requests}>
          {recentRequests.map(request => <RequestRow key={request.kind + request.grant} request={request} />)}
        </ul>
        {moreRequests.length > 0 && <details className={styles.more}>
          <summary>Show {moreRequests.length} more {moreRequests.length === 1 ? "request" : "requests"}</summary>
          <ul className={styles.requests}>
            {moreRequests.map(request => <RequestRow key={request.kind + request.grant} request={request} />)}
          </ul>
        </details>}
        {(contactsPage > 1 || hasMore) && <div className="row-start" style={{ marginTop: 12 }}>
          {contactsPage>1 && <CandidatePaginationLink target="contactsPage" page={contactsPage-1}>Previous requests</CandidatePaginationLink>}
          {hasMore && <CandidatePaginationLink target="contactsPage" page={contactsPage+1}>More requests</CandidatePaginationLink>}
        </div>}
      </section>}

      <section id="journey" className={styles.journey} aria-labelledby="journey-heading">
        <h2 id="journey-heading">Your path to being found</h2>
        <p className="muted">{stepsDone} of {journey.steps.length} steps done.</p>
        <ol className={styles.steps}>
          {journey.steps.map((step) => (
            <li
              key={step.key}
              className={`${styles.step} ${step.state === "current" || step.state === "waiting" ? styles.isCurrent : ""} ${step.state === "done" ? styles.isDone : ""}`}
              aria-current={step.state === "current" || step.state === "waiting" ? "step" : undefined}
            >
              <p className={styles.stepTitle}>{step.title}</p>
              <span className={styles.stepState}>{STATE_LABEL[step.state]}</span>
              <p className={styles.stepDetail}>{step.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <div id="your-interviews" className={styles.section}>
        {params.booked === "1" && (
          <p className={styles.confirmation} role="status">
            Interview time reserved. Your interviewer adds the meeting link here
            before the start. After the interview, your scored feedback appears
            below once it is reviewed.
          </p>
        )}
        <InterviewSessions
          sessions={sessions.map((session) => ({
            id: session.id,
            startsAt: session.startsAt.toISOString(),
            status: session.status,
            rescheduleCount: session.rescheduleCount,
            domainName: session.domainName,
            otherParticipant: session.otherParticipant,
            timeZone: session.timeZone,
            canChange: session.canChange,
            canReportNoShow: session.canReportNoShow,
            canStart: session.canStart,
            meetingUrl: session.meetingUrl,
            canManageMeeting: session.canManageMeeting,
          }))}
          rescheduleOptions={availableSlots.map((slot) => ({
            id: slot.id,
            startsAt: slot.startsAt.toISOString(),
            timeZone: slot.timeZone,
            domainName: slot.domain.name,
          }))}
        />
      </div>
      <InterviewBooking
        slots={availableSlots.map((slot) => ({
          id: slot.id,
          domainName: slot.domain.name,
          interviewerName: slot.interviewer.name,
          startsAt: slot.startsAt.toISOString(),
          timeZone: slot.timeZone,
        }))}
      />
      <InterviewFeedback items={interviewFeedback} sharing={interviewSharing} />

      <section id="quizzes" className={styles.section} aria-labelledby="quizzes-heading">
        <h2 id="quizzes-heading">Quizzes</h2>
        <p className="muted">
          {totalTracks} {totalTracks === 1 ? "track" : "tracks"} available · {completedCount} completed · {inProgressCount} in progress.
          Quiz scores support your profile. Your professional interview sets your leaderboard rank.
        </p>
        <div className="split candidate-catalog">
          <CatalogExplorer
            domains={domains}
            attemptStatuses={attemptStatuses}
            totalTracks={totalTracks}
          />

          <aside className="sticky">
            <section className="card">
              <div className="row" style={{ marginBottom: 8 }}>
                <h3 style={{ margin: 0 }}>Your results &amp; attempts</h3>
                <span className="badge tabular">{attempts.length}</span>
              </div>
              {!attempts.length && (
                <p className="muted small" style={{ marginBottom: 0 }}>
                  {totalAttempts === 0
                    ? "Your first attempt will appear here after you start a quiz."
                    : `There are no attempts on page ${page}. Use Previous attempts to return to your history.`}
                </p>
              )}
              {recentAttempts.map(attemptItem)}
              {olderAttempts.length > 0 && (
                <details className={styles.more}>
                  <summary>Show {olderAttempts.length} more</summary>
                  {olderAttempts.map(attemptItem)}
                </details>
              )}
              {(page > 1 || page * 20 < totalAttempts) && (
                <div className="row" style={{ marginTop: 12 }}>
                  {page > 1 && (
                    <CandidatePaginationLink target="page" page={page - 1}>
                      Previous attempts
                    </CandidatePaginationLink>
                  )}
                  {page * 20 < totalAttempts && (
                    <CandidatePaginationLink target="page" page={page + 1}>
                      More attempts
                    </CandidatePaginationLink>
                  )}
                </div>
              )}
            </section>
          </aside>
        </div>
        {(tracksPage > 1 || tracksPage * 50 < totalTracks) && (
          <div className="row" style={{ marginTop: 16 }}>
            {tracksPage > 1 && <CandidatePaginationLink target="tracksPage" page={tracksPage - 1}>Previous tracks</CandidatePaginationLink>}
            {tracksPage * 50 < totalTracks && <CandidatePaginationLink target="tracksPage" page={tracksPage + 1}>More tracks</CandidatePaginationLink>}
          </div>
        )}
      </section>
    </>
  );
}
