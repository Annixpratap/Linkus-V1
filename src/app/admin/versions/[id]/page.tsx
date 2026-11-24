import { currentUser } from "@/lib/session";
import { draftDetails } from "@/features/administration/service";
import { editQuestion, publish } from "@/app/actions";
export default async function Version({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const u = await currentUser();
  const { id } = await params;
  const v = await draftDetails(u.id, id);
  return (
    <>
      <p className="eyebrow">Assessment content</p>
      <h1>Version {v.number}</h1>
      <span className="badge">{v.status}</span>
      <p className="lead">
        {v.status === "DRAFT"
          ? "Review every question and its key before publication."
          : "Published content is frozen. Create a new draft to change the assessment."}
      </p>
      {v.questions.map((q) => (
        <form action={editQuestion} key={q.id} className="card">
          <fieldset disabled={v.status !== "DRAFT"}>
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
            {q.options.map((o, i) => (
              <label key={o.id}>
                Option {i + 1}
                <input name={`option${i}`} defaultValue={o.text} required />
              </label>
            ))}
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
            {v.status === "DRAFT" && <button>Save question</button>}
          </fieldset>
        </form>
      ))}
      {v.status === "DRAFT" && (
        <form action={publish}>
          <input type="hidden" name="id" value={id} />
          <button>Publish reviewed version</button>
          <p className="small muted">
            Publishing freezes questions, keys, points and the time limit.
          </p>
        </form>
      )}
    </>
  );
}
