import { ActionForm, ActionSubmit } from "@/app/action-form";
import { resolveInterviewNoShow } from "@/app/actions";

export type NoShowReview = {
  id: string;
  startsAt: string;
  domainName: string;
  candidateName: string;
  interviewerName: string;
};

export default function NoShowReviewQueue({ items }: { items: NoShowReview[] }) {
  return (
    <section className="card" aria-labelledby="no-show-heading">
      <h2 id="no-show-heading">Interview attendance review</h2>
      <p className="small muted">Resolve reported no-shows without automatic penalties. This records an operational outcome only.</p>
      {items.length === 0 ? (
        <p className="small muted">No attendance reports need review.</p>
      ) : items.map((item) => (
        <ActionForm action={resolveInterviewNoShow} className="divider" key={item.id}>
          <input name="sessionId" type="hidden" value={item.id} />
          <h3>{item.domainName} · {new Date(item.startsAt).toLocaleString("en")}</h3>
          <p className="small muted">Candidate: {item.candidateName} · Interviewer: {item.interviewerName}</p>
          <label>
            Reviewed outcome
            <select name="outcome" defaultValue="" required>
              <option disabled value="">Choose an outcome</option>
              <option value="CANDIDATE_NO_SHOW">Candidate did not attend</option>
              <option value="INTERVIEWER_NO_SHOW">Interviewer did not attend</option>
              <option value="NO_FAULT_FOUND">No fault found</option>
              <option value="INCONCLUSIVE">Inconclusive</option>
            </select>
          </label>
          <ActionSubmit pendingLabel="Recording…">Record review</ActionSubmit>
        </ActionForm>
      ))}
    </section>
  );
}
