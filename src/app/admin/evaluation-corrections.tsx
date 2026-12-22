import { ActionForm, ActionSubmit } from "@/app/action-form";
import { correctInterviewEvaluation } from "@/app/actions";

import { EvaluationFields } from "@/app/evaluation-fields";
import type { publishedEvaluationsForCorrection } from "@/features/interviews/review";

type Item = Awaited<
  ReturnType<typeof publishedEvaluationsForCorrection>
>[number];

export default function EvaluationCorrections({ items }: { items: Item[] }) {
  return (
    <section className="card" aria-labelledby="evaluation-corrections-heading">
      <p className="eyebrow">Immutable correction history</p>
      <h2 id="evaluation-corrections-heading">
        Published evaluation revisions
      </h2>
      <p className="small muted">
        Check each observation against the revised rating. The candidate sees
        observations after publication. The correction reason stays private to
        administrators.
      </p>
      {!items.length ? (
        <p className="small muted">
          No published evaluations are available to correct.
        </p>
      ) : (
        items.map((item) => (
          <details className="divider" key={item.id}>
            <summary>
              {item.session.candidate.name} · {item.rubricVersion.rubric.title}{" "}
              v{item.rubricVersion.number} ·{" "}
              {item.session.startsAt.toLocaleDateString("en")} · revision{" "}
              {item.revision} · {Number(item.score).toFixed(2)}/100
            </summary>
            <ActionForm action={correctInterviewEvaluation}>
              <input name="evaluationId" type="hidden" value={item.id} />
              {item.ratings.map((rating) => (
                <div className="divider" key={rating.criterionId}>
                  <h4>
                    {rating.criterion.title} · {rating.criterion.weight}%
                  </h4>
                  <EvaluationFields
                    id={rating.criterionId}
                    criterion={rating.criterion}
                    rating={rating.rating}
                    observation={rating.observation}
                  />
                </div>
              ))}
              <label>
                Private correction reason
                <textarea
                  name="correctionReason"
                  required
                  minLength={10}
                  maxLength={1000}
                />
              </label>
              <ActionSubmit
                className="secondary"
                pendingLabel="Creating revision…"
              >
                Create correction revision
              </ActionSubmit>
            </ActionForm>
          </details>
        ))
      )}
    </section>
  );
}
