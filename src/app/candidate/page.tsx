import { closeOverdueInterviews } from "@/features/interviews/auto-close";
import { currentUser } from "@/lib/session";
import { candidateSessions } from "@/features/interviews/service";
import Link from "next/link";
import CandidatePaginationLink from "./pagination-link";
import { contactInbox } from "@/features/recruiting/service";
import { candidateJourney, type JourneyState, type JourneyStepKey } from "@/features/candidate-profile/journey";
import { ActionForm, ActionSubmit } from "@/app/action-form";
import { changeEvidence } from "@/app/actions";
import styles from "./journey.module.css";

// The most recent items stay visible; older ones sit behind a disclosure.
const VISIBLE_REQUESTS = 3;
const VISIBLE_SESSIONS = 3;

const STATE_LABEL: Record<JourneyState, string> = {
  done: "Done",
  current: "Next",
  waiting: "In progress",
  "not-yet": "",
};

const NEXT_ACTION: Record<JourneyStepKey, { href: string; label: string; title: string; why: string }> = {
  profile: {
    href: "/candidate/profile",
    label: "Add a project",
    title: "Add a project you built",
    why: "Your interview starts from it, so pick the one you know best.",
  },
  practice: {
    href: "/candidate/practice",
    label: "Start a mock interview",
    title: "Rehearse with a mock interview",
    why: "Three questions, private to you. It never affects your score.",
  },
  book: {
    href: "/candidate/interviews#book",
    label: "Find an interview time",
    title: "Book a professional interview",
    why: "A professional scores it. That score is what companies see.",
  },
  review: {
    href: "/candidate/interviews",
    label: "See your interviews",
    title: "Check your interview",
    why: "Your score and feedback appear once they are checked.",
  },
  listed: {
    href: "/candidate/visibility",
    label: "Choose companies",
    title: "Choose who can find you",
    why: "Your interview is scored. Pick the companies that can see you.",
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

function when(startsAt: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
    timeZoneName: "short",
  }).format(startsAt);
}

export default async function Candidate({
  searchParams,
}: {
  searchParams: Promise<{ contactsPage?: string }>;
}) {
  const user = await currentUser();
  const params = await searchParams;
  const contactsPage = Math.max(1, Math.min(10000, Math.floor(Number(params.contactsPage) || 1)));
  // Close overdue interviews once before the parallel reads below.
  await closeOverdueInterviews();
  const [sessions, { requests, hasMore }, journey] = await Promise.all([
    candidateSessions(user.id),
    contactInbox(user.id, contactsPage),
    candidateJourney(user.id),
  ]);
  const stepsDone = journey.steps.filter((step) => step.state === "done").length;
  const upcoming = sessions
    .filter((s) => s.status === "SCHEDULED" || s.status === "IN_PROGRESS")
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const live = upcoming.find((s) => s.canStart || s.status === "IN_PROGRESS");
  const waitingReply = requests.filter((r) => r.status === "REQUESTED").length;
  const recentRequests = requests.slice(0, VISIBLE_REQUESTS);
  const moreRequests = requests.slice(VISIBLE_REQUESTS);

  // One next action: a live interview first, then recruiter replies, then the journey.
  const next = live
    ? {
        title: `Your ${live.domainName} interview is ready`,
        why: "Join from your interviews page. The meeting link is there.",
        href: "/candidate/interviews#your-interviews",
        label: "Go to your interview",
      }
    : waitingReply
      ? {
          title: `${waitingReply} ${waitingReply === 1 ? "company wants" : "companies want"} to hear from you`,
          why: "Reply below. They only see your answer, never your contact details.",
          href: "#contact-requests",
          label: "Reply to requests",
        }
      : journey.next && !(journey.waiting && journey.next === "review")
        ? NEXT_ACTION[journey.next]
        : journey.next
          ? {
              title: "Nothing to do right now",
              why: "Your interviewer is on it. Feedback appears once it is checked. You can keep practicing meanwhile.",
              href: "/candidate/practice",
              label: "Practice privately",
            }
          : {
              title: `You are listed with ${journey.listedCompanies} ${journey.listedCompanies === 1 ? "company" : "companies"}`,
              why: "Recruiter requests show up here. You can change who sees you at any time.",
              href: "/candidate/visibility",
              label: "Manage where you are listed",
            };

  return (
    <>
      <p className="eyebrow">Hi {user.name.split(" ")[0]}</p>
      <section className={styles.nextCard} aria-labelledby="next-heading">
        <p className={styles.nextLabel}>Your next step</p>
        <h1 id="next-heading">{next.title}</h1>
        <p className={styles.nextWhy}>{next.why}</p>
        <Link className="button" href={next.href}>{next.label}</Link>
      </section>

      {(requests.length > 0 || contactsPage > 1) && (
        <section id="contact-requests" className={styles.section} aria-labelledby="contact-requests-heading">
          <h2 id="contact-requests-heading">Recruiters want to hear from you</h2>
          <p className="small muted">
            They only see your answer. No email, profile or résumé is sent.
          </p>
          <ul className={styles.requests}>
            {recentRequests.map((request) => <RequestRow key={request.kind + request.grant} request={request} />)}
          </ul>
          {moreRequests.length > 0 && (
            <details className={styles.more}>
              <summary>Show {moreRequests.length} more {moreRequests.length === 1 ? "request" : "requests"}</summary>
              <ul className={styles.requests}>
                {moreRequests.map((request) => <RequestRow key={request.kind + request.grant} request={request} />)}
              </ul>
            </details>
          )}
          {(contactsPage > 1 || hasMore) && (
            <div className="row-start" style={{ marginTop: 12 }}>
              {contactsPage > 1 && <CandidatePaginationLink target="contactsPage" page={contactsPage - 1}>Previous requests</CandidatePaginationLink>}
              {hasMore && <CandidatePaginationLink target="contactsPage" page={contactsPage + 1}>More requests</CandidatePaginationLink>}
            </div>
          )}
        </section>
      )}

      <div className={styles.columns}>
        <section id="journey" className={styles.section} aria-labelledby="journey-heading">
          <h2 id="journey-heading">Your progress</h2>
          <p className="small muted">{stepsDone} of {journey.steps.length} steps done</p>
          <ol className={styles.steps}>
            {journey.steps.map((step) => (
              <li
                key={step.key}
                className={`${styles.step} ${step.state === "current" || step.state === "waiting" ? styles.isCurrent : ""} ${step.state === "done" ? styles.isDone : ""}`}
                aria-current={step.state === "current" || step.state === "waiting" ? "step" : undefined}
              >
                <div>
                  <p className={styles.stepTitle}>{step.title}</p>
                  <p className={styles.stepDetail}>{step.detail}</p>
                </div>
                {STATE_LABEL[step.state] && <span className={styles.stepState}>{STATE_LABEL[step.state]}</span>}
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.section} aria-labelledby="coming-up-heading">
          <h2 id="coming-up-heading">Coming up</h2>
          {upcoming.length ? (
            <ul className={styles.plain}>
              {upcoming.slice(0, VISIBLE_SESSIONS).map((s) => (
                <li key={s.id}>
                  <strong>{s.domainName} interview</strong>
                  <span className="small muted">{when(s.startsAt, s.timeZone)} · with {s.otherParticipant}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small muted">No interviews booked.</p>
          )}
          <Link className={styles.more} href="/candidate/interviews">
            {upcoming.length ? "Manage interviews" : "Find an interview time"}
          </Link>
          <h2 className={styles.subhead}>Also on Linkus</h2>
          <ul className={styles.plain}>
            <li><Link href="/candidate/quizzes">Take a skills quiz</Link><span className="small muted">Supports your profile. Does not set your rank.</span></li>
            <li><Link href="/candidate/practice">Practice a mock interview</Link><span className="small muted">Private, as often as you like.</span></li>
          </ul>
        </section>
      </div>
    </>
  );
}
