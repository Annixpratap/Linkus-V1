import Link from "next/link";
import { currentUser } from "@/lib/session";
import { professionalDashboard } from "@/features/professionals/service";
import { professionalAvailability, professionalSessions, interviewerTotals } from "@/features/interviews/service";
import InterviewSessions, { sessionNeedsAction } from "../interview-sessions";
import { closeOverdue, evaluationsFor } from "./data";
import styles from "./page.module.css";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

type Action = { key: string; text: string; href: string; link: string };

export default async function Professional({ searchParams }: { searchParams: Promise<{ sessions?: string }> }) {
  const u = await currentUser();
  const showAll = (await searchParams).sessions === "all";
  // Close overdue interviews once before the parallel reads below.
  await closeOverdue();
  const [applications, slots, sessions, evaluationSessions, totals] = await Promise.all([
    professionalDashboard(u.id),
    professionalAvailability(u.id),
    professionalSessions(u.id),
    evaluationsFor(u.id),
    interviewerTotals(u.id),
  ]);
  const approved = applications.filter((a) => a.status === "APPROVED");
  const pending = applications.filter((a) => a.status === "PENDING");
  const now = Date.now();
  const inProgress = sessions.filter((s) => s.status === "IN_PROGRESS").length;
  const startingSoon = sessions.filter((s) => s.status === "SCHEDULED" && sessionNeedsAction({ status: s.status, startsAt: s.startsAt.toISOString() }, now)).length;
  const paused = sessions.filter((s) => s.conflictPending).length;
  const openSlots = slots.filter((slot) => slot.status === "OPEN").length;
  // Anything not simply scheduled (in progress, under review, being reassigned) stays visible; scheduled ones only within a week.
  const current = sessions.filter((s) => s.status !== "SCHEDULED" || s.conflictPending || s.startsAt.getTime() - now < WEEK_MS);
  const shown = showAll ? sessions : current;
  const hidden = sessions.length - current.length;

  const actions: Action[] = [];
  if (!approved.length) {
    actions.push({
      key: "apply",
      text: pending.length
        ? `${plural(pending.length, "application is", "applications are")} awaiting administrator review. You can interview once a domain is approved.`
        : "Apply for a domain to start interviewing.",
      href: "/professional/domains",
      link: "Apply for a domain",
    });
  } else {
    if (inProgress) actions.push({ key: "progress", text: `${plural(inProgress, "interview is", "interviews are")} in progress.`, href: "#sessions-heading", link: "Mark complete when finished" });
    if (evaluationSessions.length) actions.push({ key: "evaluations", text: `${plural(evaluationSessions.length, "evaluation is", "evaluations are")} ready to submit.`, href: "/professional/evaluations", link: "Submit evaluations" });
    if (startingSoon) actions.push({ key: "soon", text: `${plural(startingSoon, "interview starts", "interviews start")} within 24 hours.`, href: "#sessions-heading", link: "Check meeting links" });
    if (paused) actions.push({ key: "paused", text: `${plural(paused, "interview is", "interviews are")} paused while an administrator reviews your conflict declaration.`, href: "#sessions-heading", link: "View sessions" });
    if (!openSlots) actions.push({ key: "availability", text: "You have no open interview slots, so candidates cannot book you.", href: "/professional/availability", link: "Publish availability" });
  }

  return (
    <>
      <p className={`small muted ${styles.totals}`}>
        {plural(totals.booked, "interview", "interviews")} booked or in progress · {totals.completed} completed · {plural(approved.length, "approved domain", "approved domains")}
        {pending.length > 0 && <> · {plural(pending.length, "application", "applications")} in review</>}
      </p>

      <section aria-labelledby="attention-heading" className={styles.section}>
        <h2 id="attention-heading">Needs your attention</h2>
        {actions.length ? (
          <ul className={styles.actions}>
            {actions.map((item, index) => (
              <li key={item.key}>
                <p>{item.text}</p>
                <Link className={index === 0 ? "button" : "button secondary"} href={item.href}>{item.link}</Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted" role="status">Nothing needs your action right now.</p>
        )}
      </section>

      {(sessions.length > 0 || approved.length > 0) && (
        <div className={styles.section}>
          <InterviewSessions
            professional
            sessions={shown.map((session) => ({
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
              canDeclareConflict: session.canDeclareConflict,
              conflictPending: session.conflictPending,
              profileHref: session.canReviewProfile
                ? `/professional/interviews/${encodeURIComponent(session.id)}/candidate`
                : undefined,
            }))}
            rescheduleOptions={slots
              .filter((slot) => slot.status === "OPEN")
              .map((slot) => ({
                id: slot.id,
                startsAt: slot.startsAt.toISOString(),
                timeZone: slot.timeZone,
                domainName: slot.domain.name,
              }))}
          />
          {hidden > 0 && (
            <p className={`small ${styles.more}`}>
              {showAll ? (
                <Link href="/professional">Show only the next 7 days</Link>
              ) : (
                <>
                  {plural(hidden, "session is", "sessions are")} more than 7 days away.{" "}
                  <Link href="/professional?sessions=all">Show all {sessions.length} sessions</Link>
                </>
              )}
            </p>
          )}
        </div>
      )}
    </>
  );
}
