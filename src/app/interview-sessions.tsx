import { ActionForm, ActionSubmit } from "@/app/action-form";
import {optionalSessionActor} from "@/lib/session";
import {recentRooms} from "@/features/interviews/room";
import {interviewReminder} from "@/features/interviews/reminder";
import {
  cancelInterview,
  completeInterview,
  reportInterviewNoShow,
  startInterview,
  setInterviewMeetingUrl,
  declareInterviewConflict,
} from "@/app/actions";
import styles from "./professional/sessions.module.css";
import ReschedulePicker, { type SlotChoice } from "./reschedule-picker";

export type SessionRow = {
  id: string;
  startsAt: string;
  status: string;
  rescheduleCount: number;
  domainName: string;
  otherParticipant: string;
  timeZone: string;
  canChange: boolean;
  canReportNoShow: boolean;
  canStart: boolean;
  meetingUrl: string | null;
  canManageMeeting: boolean;
  canDeclareConflict?: boolean;
  conflictPending?: boolean;
  profileHref?: string;
};

export type RescheduleOption = {
  id: string;
  startsAt: string;
  timeZone: string;
  domainName: string;
};

const VISIBLE_PER_GROUP = 5;
const SOON_MS = 24 * 60 * 60 * 1000;

const statusLabels: Record<string, string> = {
  SCHEDULED: "Scheduled",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  REASSIGNMENT_REQUIRED: "Finding a new interviewer",
  NO_SHOW_REVIEW: "Attendance under review",
};

export function sessionStatusLabel(status: string) {
  return statusLabels[status] ?? "Status unavailable";
}

/** Sessions the interviewer should act on now: in progress, or starting within 24 hours (including start times that have passed). */
export function sessionNeedsAction(session: Pick<SessionRow, "status" | "startsAt">, now: number) {
  if (session.status === "IN_PROGRESS") return true;
  if (session.status !== "SCHEDULED") return false;
  const start = Date.parse(session.startsAt);
  return Number.isFinite(start) && start - now < SOON_MS;
}

function displayTime(value: string, timeZone: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Time unavailable";
  try {
    return `${new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone }).format(date)} (${timeZone})`;
  } catch {
    return "Time unavailable";
  }
}

function compactTime(value: string, timeZone: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Time unavailable";
  try {
    return `${new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone }).format(date)} · ${timeZone}`;
  } catch {
    return "Time unavailable";
  }
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/** Plain-language state for a session, using relative time when it helps the interviewer act. */
function sessionState(session: SessionRow, now: number, professional = true): { label: string; overdue: boolean } {
  const start = Date.parse(session.startsAt);
  if (session.status === "SCHEDULED" && Number.isFinite(start)) {
    const diff = start - now;
    if (diff <= 0) {
      if (!professional) return { label: "Starting now", overdue: false };
      return session.canStart ? { label: "Ready to start", overdue: false } : { label: "Start time passed", overdue: true };
    }
    if (diff < 60 * 60 * 1000) return { label: `Starts in ${plural(Math.max(1, Math.round(diff / 60000)), "minute")}`, overdue: false };
    if (diff < SOON_MS) return { label: `Starts in ${plural(Math.round(diff / 3600000), "hour")}`, overdue: false };
  }
  // Interviews last 60 minutes; one still open after that needs closing out.
  if (session.status === "IN_PROGRESS" && Number.isFinite(start) && now - start > 60 * 60 * 1000)
    return professional
      ? { label: "Ended · mark complete or it closes within the hour", overdue: true }
      : { label: "Ended · closing shortly", overdue: false };
  return { label: sessionStatusLabel(session.status), overdue: false };
}

function SessionControls({
  session,
  professional,
  rescheduleOptions,
  demoRoom,
}: {
  session: SessionRow;
  professional: boolean;
  rescheduleOptions: SlotChoice[];
  demoRoom: boolean;
}) {
  return (
    <>
      {demoRoom && <p><a href={`/interviews/${encodeURIComponent(session.id)}/room`}>Open interview room</a></p>}
      {process.env.NODE_ENV !== "production" && <p><a href={`/interviews/${encodeURIComponent(session.id)}/recording`}>Recording preferences</a></p>}
      {session.status==="SCHEDULED" && (!professional || session.canManageMeeting) && (
        <p className="small muted">
          <a download="linkus-interview.ics" href={interviewReminder(session.id,session.startsAt)}>Add a 15-minute calendar reminder</a>
          {" "}· Update your calendar manually after changes.
        </p>
      )}
      {professional && session.profileHref && <p><a href={session.profileHref}>Review candidate profile and résumé</a></p>}
      {professional && session.canDeclareConflict && (
        <details className="divider">
          <summary>Declare a potential conflict</summary>
          <ActionForm action={declareInterviewConflict}>
            <input name="sessionId" type="hidden" value={session.id} />
            <label>Private explanation<textarea name="explanation" required minLength={10} maxLength={1000} /></label>
            <p className="small muted">Only Linkus administrators can read this declaration. The interview is paused until they review it.</p>
            <ActionSubmit className="secondary" pendingLabel="Sending…">Send declaration</ActionSubmit>
          </ActionForm>
        </details>
      )}
      {professional && session.canManageMeeting && (session.status === "SCHEDULED" || session.status === "IN_PROGRESS") && (
        <ActionForm action={setInterviewMeetingUrl}>
          <input name="sessionId" type="hidden" value={session.id} />
          <label>
            Meeting link (HTTPS)
            <input autoComplete="url" defaultValue={session.meetingUrl ?? ""} maxLength={2048} name="meetingUrl" type="url" />
          </label>
          <p className="small muted">Use a link from a supported meeting service. Only you and the candidate can see it. Leave it empty to remove the link.</p>
          <ActionSubmit className="secondary" pendingLabel="Saving…">Save meeting link</ActionSubmit>
        </ActionForm>
      )}
      {session.status === "SCHEDULED" && session.canChange && (
        <div className="row-start">
          <ActionForm action={cancelInterview}>
            <input name="sessionId" type="hidden" value={session.id} />
            <ActionSubmit className="secondary" pendingLabel="Cancelling…">Cancel interview</ActionSubmit>
          </ActionForm>
          {session.rescheduleCount < 1 && rescheduleOptions.length > 0 && (
            <ReschedulePicker sessionId={session.id} choices={rescheduleOptions} />
          )}
        </div>
      )}
      {session.status === "SCHEDULED" && !session.canChange && (
        <p className="small muted">Cancelling and rescheduling close 24 hours before the start.</p>
      )}
      {session.status === "SCHEDULED" && session.canChange && session.rescheduleCount >= 1 && (
        <p className="small muted">This interview has already been rescheduled once, so it can only be cancelled.</p>
      )}
      {session.status === "SCHEDULED" && session.canReportNoShow && (
        <ActionForm action={reportInterviewNoShow}>
          <input name="sessionId" type="hidden" value={session.id} />
          <p className="small muted">A Linkus administrator reviews each report. No penalty is applied automatically.</p>
          <ActionSubmit className="secondary" pendingLabel="Sending…">Report a no-show</ActionSubmit>
        </ActionForm>
      )}
    </>
  );
}

function statusNote(session: SessionRow) {
  if (session.status === "REASSIGNMENT_REQUIRED") return "Linkus will assign another interviewer or cancel this session.";
  if (session.status === "NO_SHOW_REVIEW") return "A Linkus administrator is reviewing the attendance report.";
  return null;
}

function ProfessionalSession({
  session,
  now,
  rescheduleOptions,
  demoRoom,
}: {
  session: SessionRow;
  now: number;
  rescheduleOptions: SlotChoice[];
  demoRoom: boolean;
}) {
  const state = sessionState(session, now);
  const when = compactTime(session.startsAt, session.timeZone);
  const note = statusNote(session);
  return (
    <li className={styles.session}>
      <div className={styles.line}>
        <p className={styles.who}><strong>{session.otherParticipant}</strong> <span className="muted">· {session.domainName}</span></p>
        <p className={`${styles.state} ${state.overdue ? styles.attention : ""}`}>{state.label}</p>
        <p className={styles.when}><time dateTime={session.startsAt}>{when}</time></p>
      </div>
      {session.conflictPending && (
        <p className={styles.note}>Paused: your conflict declaration is awaiting private review by a Linkus administrator. This interview cannot start until it is resolved.</p>
      )}
      {note && <p className={styles.note}>{note}</p>}
      {(session.meetingUrl || session.canStart || session.status === "IN_PROGRESS") && (
        <div className={styles.actions}>
          {session.meetingUrl && <p><a href={session.meetingUrl} rel="noreferrer noopener" target="_blank">Open meeting link</a></p>}
          {session.canStart && session.status === "SCHEDULED" && (
            <ActionForm action={startInterview}>
              <input name="sessionId" type="hidden" value={session.id} />
              <ActionSubmit pendingLabel="Starting…">Mark interview in progress</ActionSubmit>
            </ActionForm>
          )}
          {session.status === "IN_PROGRESS" && (
            <ActionForm action={completeInterview}>
              <input name="sessionId" type="hidden" value={session.id} />
              <ActionSubmit pendingLabel="Saving…">Mark interview complete</ActionSubmit>
            </ActionForm>
          )}
        </div>
      )}
      <details className={styles.manage}>
        <summary>
          Session options<span className={styles.srOnly}> for {session.otherParticipant}, {when}</span>
        </summary>
        <div className={styles.manageBody}>
          <p className="small muted"><time dateTime={session.startsAt}>{displayTime(session.startsAt, session.timeZone)}</time></p>
          <SessionControls session={session} professional rescheduleOptions={rescheduleOptions} demoRoom={demoRoom} />
        </div>
      </details>
    </li>
  );
}

export default async function InterviewSessions({
  sessions,
  rescheduleOptions = [],
  professional = false,
}: {
  rescheduleOptions?: RescheduleOption[];
} & (
  | { professional: true; sessions: (SessionRow & Required<Pick<SessionRow, "canDeclareConflict" | "conflictPending">>)[] }
  | { professional?: false; sessions: SessionRow[] }
)) {
  const actor = await optionalSessionActor();
  const history = actor?.source === "demo" ? await recentRooms(actor.user.id, professional) : [];
  const demoRoom = actor?.source === "demo";
  // Format once and reuse the same array for every session in a domain.
  const choices = new Map<string, SlotChoice[]>();
  for (const slot of rescheduleOptions) {
    const group = choices.get(slot.domainName) ?? [];
    group.push({ id: slot.id, label: displayTime(slot.startsAt, slot.timeZone) });
    choices.set(slot.domainName, group);
  }
  const recordings = history.length > 0 && <details><summary>Recent interview recordings</summary>
    {history.map(item=><p key={item.id}><a href={`/interviews/${item.id}/room`}>{item.domain.name} · {item.startsAt.toUTCString()}</a></p>)}
  </details>;

  if (professional) {
    const now = Date.now();
    const needsAction = sessions.filter((session) => sessionNeedsAction(session, now));
    const later = sessions.filter((session) => !sessionNeedsAction(session, now));
    const overflow = [...needsAction.slice(VISIBLE_PER_GROUP), ...later.slice(VISIBLE_PER_GROUP)];
    const renderRow = (session: SessionRow) => (
      <ProfessionalSession key={session.id} session={session} now={now} rescheduleOptions={choices.get(session.domainName) ?? []} demoRoom={demoRoom} />
    );
    return (
      <section aria-labelledby="sessions-heading" className={styles.panel}>
        <p className="eyebrow">Interview schedule</p>
        <h2 id="sessions-heading">Upcoming sessions</h2>
        <p className="small muted">
          Times use each session’s time zone. Cancelling and rescheduling close 24 hours before the start, and each interview can be rescheduled once.
        </p>
        {sessions.length === 0 ? (
          <p className={`small muted ${styles.empty}`} role="status">No upcoming interview sessions. Booked sessions appear here.</p>
        ) : (
          <>
            {needsAction.length > 0 && (
              <>
                <h3 className={styles.groupHeading} id="sessions-action-heading">Needs your action ({needsAction.length})</h3>
                <ol aria-labelledby="sessions-action-heading" className={styles.list}>{needsAction.slice(0, VISIBLE_PER_GROUP).map(renderRow)}</ol>
              </>
            )}
            {later.length > 0 && (
              <>
                <h3 className={styles.groupHeading} id="sessions-later-heading">Later ({later.length})</h3>
                <ol aria-labelledby="sessions-later-heading" className={styles.list}>{later.slice(0, VISIBLE_PER_GROUP).map(renderRow)}</ol>
              </>
            )}
            {overflow.length > 0 && (
              <details className={styles.more}>
                <summary>Show {plural(overflow.length, "more session")}</summary>
                <ol aria-label="More sessions" className={styles.list}>{overflow.map(renderRow)}</ol>
              </details>
            )}
          </>
        )}
        {recordings}
      </section>
    );
  }

  // Soonest upcoming or live sessions first; older ones collapse below.
  const now = Date.now();
  const current = (row: SessionRow) => Date.parse(row.startsAt) >= now - 60 * 60 * 1000;
  const ordered = [
    ...sessions.filter(current).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)),
    ...sessions.filter((row) => !current(row)).sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt)),
  ];
  const renderCandidateRow = (session: SessionRow) => {
    const note = statusNote(session);
    return (
      <li className="divider" key={session.id}>
        <p className="small muted">{session.domainName} · {sessionState(session, now, false).label}</p>
        <h3>Interviewer: {session.otherParticipant}</h3>
        <p><time dateTime={session.startsAt}>{displayTime(session.startsAt, session.timeZone)}</time></p>
        {session.meetingUrl && <p><a href={session.meetingUrl} rel="noreferrer noopener" target="_blank">Open meeting link</a></p>}
        <SessionControls session={session} professional={false} rescheduleOptions={choices.get(session.domainName) ?? []} demoRoom={demoRoom} />
        {note && <p className="small muted">{note}</p>}
      </li>
    );
  };
  return (
    <section aria-labelledby="sessions-heading" className="card">
      <p className="eyebrow">Interview schedule</p>
      <h2 id="sessions-heading">Upcoming sessions</h2>
      {recordings}
      <p className="small muted">
        Your interviewer adds the meeting link before the session. You can cancel
        or reschedule until 24 hours before the start, and each interview can be
        rescheduled once.
      </p>
      {sessions.length === 0 ? (
        <p className="small muted" role="status">No upcoming interview sessions.</p>
      ) : (
        <>
          <ol className="plain-list">{ordered.slice(0, VISIBLE_PER_GROUP).map(renderCandidateRow)}</ol>
          {ordered.length > VISIBLE_PER_GROUP && (
            <details className={styles.more}>
              <summary>Show {plural(ordered.length - VISIBLE_PER_GROUP, "more session")}</summary>
              <ol aria-label="More sessions" className="plain-list">{ordered.slice(VISIBLE_PER_GROUP).map(renderCandidateRow)}</ol>
            </details>
          )}
        </>
      )}
    </section>
  );
}
