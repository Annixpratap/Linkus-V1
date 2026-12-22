import { ActionForm, ActionSubmit } from "@/app/action-form";
import { publishEvaluation } from "@/app/actions";
import type { submittedInterviewEvaluations } from "@/features/interviews/evaluations";
import styles from "./evaluation-review.module.css";

type Items = Awaited<ReturnType<typeof submittedInterviewEvaluations>>;
type Rating = Items[number]["ratings"][number];

function observationLabel(row: Rating) {
  if (!row.observation)
    return row.previouslyObserved ? "Observation removed" : "No observation";
  if (row.previousRating === null) return "Observation";
  if (!row.previouslyObserved) return "Observation added";
  return row.observationChanged
    ? "Observation revised"
    : "Observation unchanged";
}

function CriterionReview({ row }: { row: Rating }) {
  const { criterion, previousRating, rating, observation } = row;
  const changed = previousRating !== null && previousRating !== rating;
  const anchor = [
    criterion.anchor0,
    criterion.anchor1,
    criterion.anchor2,
    criterion.anchor3,
    criterion.anchor4,
  ][rating];
  return (
    <li className={styles.criterion}>
      <div>
        <strong>{criterion.title}</strong>
        <p className="small muted">{criterion.weight}% weight</p>
        <p className="tabular">
          {changed && (
            <span className="muted">From {previousRating}/4 to </span>
          )}
          <strong>{rating}/4</strong>
        </p>
      </div>
      <div>
        <p>{anchor}</p>
        <p className="small">
          <strong>{observationLabel(row)}</strong>
        </p>
        {observation && <p>{observation}</p>}
        {changed && observation && !row.observationChanged && (
          <p className="small muted">
            Check that the original observation still supports this new rating.
          </p>
        )}
      </div>
    </li>
  );
}

export default function EvaluationReview({ items }: { items: Items }) {
  return (
    <section className="card" aria-labelledby="evaluation-review-heading">
      <h2 id="evaluation-review-heading">
        Interview evaluations awaiting review
      </h2>
      {!items.length ? (
        <p className="small muted">No submitted evaluations need review.</p>
      ) : (
        <p className="muted">
          Candidates see the ratings and observations after publication.
          Employer reports exclude observations and correction reasons.
        </p>
      )}
      {items.map((item) => (
        <article className={`divider ${styles.review}`} key={item.id}>
          <p className="eyebrow">
            {item.session.domain.name} · {item.rubricVersion.rubric.title} v
            {item.rubricVersion.number} · Revision {item.revision}
          </p>
          <h3>
            {item.session.candidate.name} ·{" "}
            {item.session.startsAt.toLocaleDateString("en")}
          </h3>
          <div className={styles.summary}>
            <strong className="tabular">
              {Number(item.score).toFixed(2)} / 100
            </strong>
            <span>
              Observations on {item.observationCount} of {item.ratings.length}{" "}
              criteria
            </span>
          </div>
          {item.previousRevision !== null && (
            <div className="review-reason">
              <strong>Private correction reason</strong>
              <p>{item.correctionReason}</p>
              <p className="small muted">
                Publishing replaces revision {item.previousRevision} and revokes
                its employer access. The candidate decides whether to share
                again.
              </p>
            </div>
          )}
          <ul className={styles.criteria}>
            {item.ratings.map((row) => (
              <CriterionReview row={row} key={row.criterionId} />
            ))}
          </ul>
          <ActionForm action={publishEvaluation}>
            <input name="evaluationId" type="hidden" value={item.id} />
            <ActionSubmit
              ariaLabel={`Publish to candidate · ${item.session.candidate.name} · revision ${item.revision}`}
              pendingLabel="Publishing…"
            >
              Publish to candidate
            </ActionSubmit>
          </ActionForm>
        </article>
      ))}
    </section>
  );
}
