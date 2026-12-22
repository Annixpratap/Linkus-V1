import { ActionForm, ActionSubmit } from "@/app/action-form";
import { cancelReassignmentRequired, reassignInterview } from "@/app/actions";

export type ReassignmentItem = {
  id: string;
  startsAt: string;
  domainName: string;
  candidateName: string;
};

export type OpenSlot = {
  id: string;
  startsAt: string;
  timeZone: string;
  domainName: string;
  interviewerName: string;
};

export default function ReassignmentQueue({ items, slots }: { items: ReassignmentItem[]; slots: OpenSlot[] }) {
  return (
    <section className="card" aria-labelledby="reassignment-heading">
      <h2 id="reassignment-heading">Sessions needing reassignment</h2>
      <p className="small muted">Approval changes stop delivery by the previous interviewer. Reassign to an approved interviewer in the same domain or cancel the session.</p>
      {items.length === 0 ? <p className="small muted">No sessions need reassignment.</p> : items.map((item) => (
        <div className="divider" key={item.id}>
          <h3>{item.domainName} · {new Date(item.startsAt).toLocaleString("en")}</h3>
          <p className="small muted">Candidate: {item.candidateName}</p>
          {slots.some((slot) => slot.domainName === item.domainName) && (
            <ActionForm action={reassignInterview}>
              <input name="sessionId" type="hidden" value={item.id} />
              <label>
                Approved interviewer time
                <select name="availabilityId" defaultValue="" required>
                  <option disabled value="">Choose a replacement</option>
                  {slots.filter((slot) => slot.domainName === item.domainName).map((slot) => (
                    <option key={slot.id} value={slot.id}>{slot.interviewerName} · {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: slot.timeZone }).format(new Date(slot.startsAt))} ({slot.timeZone})</option>
                  ))}
                </select>
              </label>
              <ActionSubmit pendingLabel="Reassigning…">Reassign session</ActionSubmit>
            </ActionForm>
          )}
          <ActionForm action={cancelReassignmentRequired}>
            <input name="sessionId" type="hidden" value={item.id} />
            <ActionSubmit className="secondary" pendingLabel="Cancelling…">Cancel session</ActionSubmit>
          </ActionForm>
        </div>
      ))}
    </section>
  );
}
