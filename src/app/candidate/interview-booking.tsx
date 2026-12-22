import Link from "next/link";
import { ActionForm, ActionSubmit } from "@/app/action-form";
import { bookInterview } from "@/app/actions";
import styles from "./journey.module.css";

export type InterviewSlot = {
  id: string;
  domainName: string;
  interviewerName: string;
  startsAt: string;
  timeZone: string;
};

// Enough to compare a few options without turning the workspace into a timetable.
const VISIBLE_SLOTS = 5;

function formatSlotTime(startsAt: string, timeZone: string) {
  const date = new Date(startsAt);
  if (!Number.isFinite(date.getTime())) return "Time unavailable";

  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "full",
      timeStyle: "short",
      timeZone,
    }).format(date);
  } catch {
    return "Time unavailable";
  }
}

function SlotItem({ slot }: { slot: InterviewSlot }) {
  const when = formatSlotTime(slot.startsAt, slot.timeZone);
  return (
    <li className="divider">
      <p>
        <strong>{slot.domainName}</strong> with {slot.interviewerName}
      </p>
      <p className="small muted">
        <time dateTime={slot.startsAt}>{when}</time>{" "}
        <span>({slot.timeZone})</span>
      </p>
      <ActionForm action={bookInterview}>
        <input type="hidden" name="availabilityId" value={slot.id} />
        <ActionSubmit
          pendingLabel="Booking…"
          ariaLabel={`Book this time: ${slot.domainName} interview with ${slot.interviewerName} on ${when} (${slot.timeZone})`}
        >
          Book this time
        </ActionSubmit>
      </ActionForm>
    </li>
  );
}

export default function InterviewBooking({
  slots,
}: {
  slots: InterviewSlot[];
}) {
  const visible = slots.slice(0, VISIBLE_SLOTS);
  const rest = slots.slice(VISIBLE_SLOTS);
  return (
    <section id="book" className={`card ${styles.section}`} aria-labelledby="interview-slots-heading">
      <h2 id="interview-slots-heading">Book a professional interview</h2>
      <p className="muted">
        Reserve 60 minutes with a professional in your field and talk through a
        project you built. Times are shown in the interviewer’s time zone. Once
        booked, the interview appears under Your interviews, where your
        interviewer adds the meeting link and you can save a calendar reminder.
      </p>

      {slots.length === 0 ? (
        <div role="status">
          <p>
            <strong>No interview times are open right now.</strong> New times
            appear here when interviewers add them, so check back soon.
          </p>
          <p>Meanwhile, you can prepare:</p>
          <ul>
            <li>
              <Link href="/candidate/profile">Add the project you want to discuss</Link>{" "}
              so your interviewer has context.
            </li>
            <li>
              <Link href="/candidate/practice">Practice a mock interview</Link>{" "}
              privately. It never affects your score.
            </li>
          </ul>
        </div>
      ) : (
        <>
          <ol className="plain-list">
            {visible.map((slot) => (
              <SlotItem slot={slot} key={slot.id} />
            ))}
          </ol>
          {rest.length > 0 && (
            <details className={styles.more}>
              <summary>
                Show {rest.length} more {rest.length === 1 ? "time" : "times"}
              </summary>
              <ol className="plain-list" start={VISIBLE_SLOTS + 1}>
                {rest.map((slot) => (
                  <SlotItem slot={slot} key={slot.id} />
                ))}
              </ol>
            </details>
          )}
        </>
      )}
    </section>
  );
}
