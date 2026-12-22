import { ActionForm, ActionSubmit } from "@/app/action-form";
import { resolveInterviewConflict } from "@/app/actions";

type ConflictItem = {
  id: string;
  explanation: string;
  createdAt: Date;
  declarer: { name: string };
  session: { id: string; startsAt: Date; candidate: { name: string }; domain: { name: string } };
};

export default function ConflictReview({ items }: { items: ConflictItem[] }) {
  return (
    <section className="card" aria-labelledby="conflict-review-heading">
      <p className="eyebrow">Private operator queue</p>
      <h2 id="conflict-review-heading">Declared interviewer conflicts</h2>
      <p className="small muted">Declarations and disposition notes are private. A recusal moves the scheduled session into the existing reassignment queue.</p>
      {!items.length ? <p className="small muted">No conflict declarations need review.</p> : items.map((item) => (
        <article className="divider" key={item.id}>
          <p className="eyebrow">{item.session.domain.name} · {item.declarer.name}</p>
          <h3>{item.session.candidate.name} · {new Date(item.session.startsAt).toLocaleString("en", { timeZone: "UTC" })} UTC</h3>
          <p>{item.explanation}</p>
          <ActionForm action={resolveInterviewConflict}>
            <input name="conflictId" type="hidden" value={item.id} />
            <label>Private operator note<textarea name="reviewNote" minLength={5} maxLength={1000} required /></label>
            <div className="row-start">
              <ActionSubmit className="secondary" name="disposition" value="CLEARED" pendingLabel="Reviewing…">Clear declaration</ActionSubmit>
              <ActionSubmit name="disposition" value="RECUSED" pendingLabel="Reviewing…">Recuse and reassign</ActionSubmit>
            </div>
          </ActionForm>
        </article>
      ))}
    </section>
  );
}
