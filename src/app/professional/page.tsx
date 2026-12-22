import { closeOverdueInterviews } from "@/features/interviews/auto-close";
import { currentUser } from "@/lib/session";
import { catalog, catalogCount } from "@/features/catalog/service";
import { professionalDashboard } from "@/features/professionals/service";
import { professionalAvailability, professionalSessions, interviewerTotals } from "@/features/interviews/service";
import { apply } from "@/app/actions";
import { ActionForm, ActionSubmit } from "@/app/action-form";
import AvailabilityManager from "./availability-manager";
import Link from "next/link";
import InterviewSessions, { sessionNeedsAction } from "../interview-sessions";
import styles from "./page.module.css";
import EvaluationWorkbench from "./evaluation-workbench";
import { eligibleInterviewEvaluations, interviewerEvaluationHistory } from "@/features/interviews/evaluations";
import { eligibleCalibrationCases } from "@/features/interviews/review";
import CalibrationWorkbench from "./calibration-workbench";

const applicationStates: Record<string, string> = {
  APPROVED: "Approved",
  PENDING: "Awaiting review",
  REJECTED: "Not approved",
};

const applicationExplanations: Record<string, string> = {
  APPROVED: "You can publish interview slots and evaluate completed interviews in this domain.",
  PENDING: "An administrator is reviewing your application. You can’t interview or evaluate in this domain until it is approved.",
  REJECTED: "You can’t interview or evaluate in this domain.",
};

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

export default async function Professional({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const u = await currentUser();
  const page = Math.max(1, Math.min(10000, Math.floor(Number((await searchParams).page) || 1)));
  // Close overdue interviews once before the parallel reads below.
  await closeOverdueInterviews();
  const [applications, domains, totalDomains, slots, sessions, evaluationSessions, evaluationHistory, calibrationCases, totals] = await Promise.all([
    professionalDashboard(u.id),
    catalog(page),
    catalogCount(),
    professionalAvailability(u.id),
    professionalSessions(u.id),
    eligibleInterviewEvaluations(u.id),
    interviewerEvaluationHistory(u.id),
    eligibleCalibrationCases(u.id),
    interviewerTotals(u.id),
  ]);
  const available = domains.filter(
    (d) => !applications.some((a) => a.domainId === d.id),
  );
  const approved = applications.filter((a) => a.status === "APPROVED");
  const pending = applications.filter((a) => a.status === "PENDING");
  const now = Date.now();
  const inProgress = sessions.filter((s) => s.status === "IN_PROGRESS").length;
  const startingSoon = sessions.filter((s) => s.status === "SCHEDULED" && sessionNeedsAction({ status: s.status, startsAt: s.startsAt.toISOString() }, now)).length;
  const paused = sessions.filter((s) => s.conflictPending).length;
  const hasDomainPages = page > 1 || page * 50 < totalDomains;

  const attention: { key: string; text: string; href: string; link: string }[] = [];
  if (inProgress) attention.push({ key: "progress", text: `${plural(inProgress, "interview is", "interviews are")} in progress.`, href: "#sessions-heading", link: "Mark complete when finished" });
  if (startingSoon) attention.push({ key: "soon", text: `${plural(startingSoon, "interview starts", "interviews start")} within 24 hours.`, href: "#sessions-heading", link: "Check meeting links" });
  if (evaluationSessions.length) attention.push({ key: "evaluations", text: `${plural(evaluationSessions.length, "evaluation is", "evaluations are")} ready to submit.`, href: "#evaluation-workbench-heading", link: "Submit evaluations" });
  if (paused) attention.push({ key: "paused", text: `${plural(paused, "interview is", "interviews are")} paused while an administrator reviews your conflict declaration.`, href: "#sessions-heading", link: "View sessions" });
  if (!applications.length) attention.push({ key: "apply", text: "Apply for a domain to start interviewing.", href: "#apply-heading", link: "Apply now" });
  else if (!approved.length && pending.length) attention.push({ key: "pending", text: `${plural(pending.length, "application is", "applications are")} awaiting administrator review. No action is needed from you.`, href: "#applications-heading", link: "View applications" });

  return (
    <>
      <p className="eyebrow">Interviewer workspace</p>
      <h1>Your interviews</h1>
      <p className="lead">
        Run booked interviews, submit evaluations and manage the domains you
        interview in. Submitted evaluations stay private until an administrator
        reviews them.
      </p>

      <dl className={styles.counts}>
        <div>
          <dt>Booked or in progress</dt>
          <dd>{totals.booked}</dd>
        </div>
        <div>
          <dt>Completed interviews</dt>
          <dd>{totals.completed}</dd>
        </div>
        <div>
          <dt>Approved domains</dt>
          <dd>{approved.length}</dd>
        </div>
        <div>
          <dt>Applications in review</dt>
          <dd>{pending.length}</dd>
        </div>
      </dl>

      <div className={styles.layout}>
        <section aria-labelledby="attention-heading" className={styles.section}>
          <h2 id="attention-heading">Needs your attention</h2>
          {attention.length ? (
            <ul className={styles.attentionList}>
              {attention.map((item) => (
                <li key={item.key}>
                  <p>{item.text} <a href={item.href}>{item.link}</a></p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted" role="status">Nothing needs your action right now.</p>
          )}
        </section>

        <aside aria-label="Interview sessions" className={styles.side}>
          <InterviewSessions
            professional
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
        </aside>

        <section aria-labelledby="applications-heading" className={styles.section}>
          <p className="eyebrow">Domains</p>
          <h2 id="applications-heading">Your applications</h2>
          {!applications.length ? (
            <p className="muted">
              You haven’t applied yet. Start with the engineering domain you
              know best, such as Frontend, Backend, Java, DSA or Machine
              Learning.
            </p>
          ) : (
            <div>
              {applications.map((a) => (
                <article className={styles.application} key={a.id}>
                  <div className={styles.applicationHead}>
                    <h3>{a.domain.name}</h3>
                    <span className={`${styles.applicationState} ${a.status === "REJECTED" ? styles.rejected : ""}`}>
                      {applicationStates[a.status] ?? "Status unavailable"}
                    </span>
                  </div>
                  <p className="small muted">
                    {a.years} years of experience ·{" "}
                    <a href={a.profileUrl} rel="noreferrer" target="_blank">
                      Submitted profile
                    </a>
                  </p>
                  <p className="small">{applicationExplanations[a.status] ?? ""}</p>
                  {a.reason && (
                    <p className="small review-reason">
                      <strong>Review reason:</strong> {a.reason}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <EvaluationWorkbench className={styles.section} sessions={evaluationSessions} history={evaluationHistory} />

        <AvailabilityManager
          className={styles.section}
          approvedDomains={approved.map((application) => ({
            id: application.domainId,
            name: application.domain.name,
          }))}
          slots={slots.map((slot) => ({
            id: slot.id,
            domainName: slot.domain.name,
            startsAt: slot.startsAt.toISOString(),
            timeZone: slot.timeZone,
            status: slot.status,
          }))}
        />

        <section aria-labelledby="apply-heading" className={styles.section}>
          <h2 id="apply-heading">Apply as an interviewer</h2>
          {available.length ? (
            <details open={!applications.length}>
              <summary>{applications.length ? "Apply for another domain" : "Application form"}</summary>
              <ActionForm action={apply} className={styles.applyForm}>
                <label htmlFor="application-domain">Domain</label>
                <select id="application-domain" name="domainId">
                  {available.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <label>
                  Years of relevant experience
                  <input name="years" type="number" min={0} max={60} required />
                </label>
                <label>
                  Professional profile URL
                  <input
                    name="profileUrl"
                    type="url"
                    placeholder="https://…"
                    required
                  />
                </label>
                <label>
                  Supporting references
                  <textarea
                    name="references"
                    minLength={10}
                    maxLength={3000}
                    placeholder="Engineering roles, systems you have reviewed, or people who can confirm your experience…"
                    required
                  />
                </label>
                <p className="small muted">
                  Only Linkus administrators can read your references.
                </p>
                <ActionSubmit pendingLabel="Submitting…">
                  Submit application
                </ActionSubmit>
              </ActionForm>
            </details>
          ) : (
            <p className="muted small">
              {hasDomainPages
                ? "You have applied for every domain on this page. Browse another page of domains."
                : "You have applied for every available domain."}
            </p>
          )}
          {hasDomainPages && (
            <div className={styles.pager}>
              {page > 1 && <Link className="button secondary" href={`/professional?page=${page - 1}`}>Previous domains</Link>}
              {page * 50 < totalDomains && <Link className="button secondary" href={`/professional?page=${page + 1}`}>More domains</Link>}
            </div>
          )}
        </section>

        <CalibrationWorkbench className={styles.section} cases={calibrationCases} />
      </div>
    </>
  );
}
