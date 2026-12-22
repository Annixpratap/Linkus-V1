import { currentUser } from "@/lib/session";
import { draftDetails } from "@/features/administration/service";
import { editQuestion, publish } from "@/app/actions";
import Link from "next/link";
import { ActionForm, ActionSubmit } from "@/app/action-form";

export default async function Version({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const u = await currentUser();
  const { id } = await params;
  const v = await draftDetails(u.id, id);
  const isDraft = v.status === "DRAFT";

  return (
    <>
      <div className="row" style={{ marginBottom: 8 }}>
        <div>
          <p className="eyebrow">Assessment content</p>
          <h1>Version {v.number}</h1>
        </div>
        <Link className="button secondary" href="/admin">
          ← Back to admin
        </Link>
      </div>
      <div className="row-start" style={{ marginBottom: 12 }}>
        <span className={`badge ${isDraft ? "badge-warning" : "badge-success"}`}>
          {v.status}
        </span>
        <span className="badge mono">{v.timeLimitMinutes} minutes</span>
        <span className="badge tabular">{v.questions.length} questions</span>
      </div>
      <p className="lead">
        {isDraft
          ? "Review every question and its answer key before publication."
          : "Published content is frozen in PostgreSQL. Create a new draft to change the assessment."}
      </p>

      {v.questions.map((q) => (
        <ActionForm action={editQuestion} key={q.id} className="card">
          <fieldset disabled={!isDraft} style={{ border: 0, padding: 0, margin: 0 }}>
            <legend>Question {q.position + 1}</legend>
            <input type="hidden" name="versionId" value={id} />
            <input type="hidden" name="position" value={q.position} />
            <label>
              Question
              <textarea
                name="text"
                defaultValue={q.text}
                minLength={5}
                required
              />
            </label>
            <label>
              Topic
              <input
                name="topic"
                defaultValue={q.topic}
                minLength={2}
                required
              />
            </label>
            <div className="grid-2">
              {q.options.map((o, i) => (
                <label key={o.id}>
                  Option {i + 1}
                  <input name={`option${i}`} defaultValue={o.text} required />
                </label>
              ))}
            </div>
            <label>
              Correct option
              <select
                name="correctIndex"
                defaultValue={q.options.findIndex((o) => o.correct)}
              >
                {[0, 1, 2, 3].map((i) => (
                  <option key={i} value={i}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </label>
            {isDraft && <ActionSubmit className="secondary" pendingLabel="Saving…">Save question</ActionSubmit>}
          </fieldset>
        </ActionForm>
      ))}

      {isDraft && (
        <section className="card">
          <ActionForm action={publish} className="row">
            <input type="hidden" name="id" value={id} />
            <div>
              <h2 style={{ marginBottom: 4 }}>Publish version {v.number}</h2>
              <p className="small muted" style={{ marginBottom: 0 }}>
                Publishing freezes questions, answer keys, points and the time
                limit permanently.
              </p>
            </div>
            <ActionSubmit pendingLabel="Publishing…">Publish reviewed version</ActionSubmit>
          </ActionForm>
        </section>
      )}
    </>
  );
}
