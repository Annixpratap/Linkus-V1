import { ActionForm, ActionSubmit } from "@/app/action-form";
import { cancelAvailability, publishAvailability } from "@/app/actions";
import styles from "./availability.module.css";

export type AvailabilityManagerProps = {
  approvedDomains: { id: string; name: string }[];
  slots: {
    id: string;
    domainName: string;
    startsAt: string;
    timeZone: string;
    status: string;
  }[];
};

function formatSlot(startsAt: string, timeZone: string) {
  const date = new Date(startsAt);
  if (Number.isNaN(date.getTime())) {
    return { dateTime: undefined, label: "Time unavailable", zone: "" };
  }

  try {
    const label = new Intl.DateTimeFormat("en", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone,
    }).format(date);
    return { dateTime: date.toISOString(), label, zone: timeZone };
  } catch {
    const label = new Intl.DateTimeFormat("en", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }).format(date);
    return { dateTime: date.toISOString(), label, zone: "UTC" };
  }
}

function statusLabel(status: string) {
  switch (status) {
    case "OPEN":
      return "Open for booking";
    case "BOOKED":
      return "Booked";
    case "CANCELLED":
      return "Cancelled";
    default:
      return "Status unavailable";
  }
}

const VISIBLE_SLOTS = 5;

function SlotRow({ slot }: { slot: AvailabilityManagerProps["slots"][number] }) {
  const time = formatSlot(slot.startsAt, slot.timeZone);
  return (
    <li className={styles.slot}>
      <p className={styles.slotText}>
        <time dateTime={time.dateTime}>{time.label}</time>
        {time.zone && <span className="muted"> ({time.zone})</span>}
        <span className="muted"> · {slot.domainName}</span>
      </p>
      <p className={styles.slotState}>{statusLabel(slot.status)}</p>
      {slot.status === "OPEN" && (
        <ActionForm action={cancelAvailability}>
          <input name="availabilityId" type="hidden" value={slot.id} />
          <ActionSubmit className="secondary" pendingLabel="Cancelling…">
            Cancel slot
          </ActionSubmit>
        </ActionForm>
      )}
    </li>
  );
}

export default function AvailabilityManager({
  approvedDomains,
  slots,
  className = "divider",
}: AvailabilityManagerProps & { className?: string }) {
  const openCount = slots.filter((slot) => slot.status === "OPEN").length;
  const extra = slots.slice(VISIBLE_SLOTS);
  return (
    <section aria-labelledby="availability-heading" className={className}>
      <p className="eyebrow">Interview scheduling</p>
      <h2 id="availability-heading">Your availability</h2>
      <p className="muted">
        Publish one-time, 60-minute slots for domains where you are approved.
        Candidates book open slots. Times are shown in the time zone attached to
        each slot.
      </p>

      {slots.length > 0 ? (
        <>
          <p className="small muted">
            {openCount} open for booking · {slots.length - openCount} booked or
            cancelled
          </p>
          <ol aria-label="Published availability" className={styles.slots}>
            {slots.slice(0, VISIBLE_SLOTS).map((slot) => (
              <SlotRow key={slot.id} slot={slot} />
            ))}
          </ol>
          {extra.length > 0 && (
            <details className={styles.more}>
              <summary>
                Show {extra.length} more {extra.length === 1 ? "slot" : "slots"}
              </summary>
              <ol aria-label="More published availability" className={styles.slots}>
                {extra.map((slot) => (
                  <SlotRow key={slot.id} slot={slot} />
                ))}
              </ol>
            </details>
          )}
        </>
      ) : (
        <p className="small muted">You have not published any upcoming slots.</p>
      )}

      <div className="divider">
        <h3>Publish a slot</h3>
        {approvedDomains.length > 0 ? (
          <ActionForm action={publishAvailability}>
            <label htmlFor="availability-domain">Approved domain</label>
            <select id="availability-domain" name="domainId" required>
              {approvedDomains.map((domain) => (
                <option key={domain.id} value={domain.id}>
                  {domain.name}
                </option>
              ))}
            </select>

            <label htmlFor="availability-start">Start date and time</label>
            <input
              id="availability-start"
              name="localStartsAt"
              type="datetime-local"
              step={900}
              required
            />
            <p className="small muted">
              Enter the wall-clock time in the IANA timezone below, even if it
              differs from your device timezone.
            </p>

            <label htmlFor="availability-time-zone">IANA timezone</label>
            <input
              id="availability-time-zone"
              name="timeZone"
              type="text"
              autoComplete="off"
              defaultValue="UTC"
              maxLength={64}
              placeholder="Asia/Kolkata"
              required
            />
            <p className="small muted">
              Use a region and city, such as Asia/Kolkata or America/New_York.
              Ambiguous or nonexistent daylight-saving times will be rejected.
            </p>

            <ActionSubmit pendingLabel="Publishing…">
              Publish availability
            </ActionSubmit>
          </ActionForm>
        ) : (
          <p className="small muted">
            You can publish slots once an administrator approves you for a
            domain.
          </p>
        )}
      </div>
    </section>
  );
}
