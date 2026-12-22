import { ActionForm, ActionSubmit } from "@/app/action-form";
import { createCalibrationCase } from "@/app/actions";

type CalibrationSummary = {
  id: string; title: string; active: boolean; reviewerCount: number; exactAgreement: number | null;
  breakdown: { id: string; title: string; pairs: number; matches: number; gap: number }[];
  rubricVersion: { number: number; rubric: { title: string; domain: { name: string } } };
};
type RubricOption = { id: string; number: number; status: string; rubric: { title: string; domain: { name: string } } };

export default function CalibrationManager({ cases, rubrics }: { cases: CalibrationSummary[]; rubrics: RubricOption[] }) {
  const published = rubrics.filter((version) => version.status === "PUBLISHED");
  return (
    <section className="card" aria-labelledby="calibration-heading">
      <p className="eyebrow">Independent synthetic cases</p>
      <h2 id="calibration-heading">Reviewer calibration</h2>
      <p className="small muted">Each pair of reviewers counts once per criterion. Exact agreement measures how often they chose the same score. These practice cases have no effect on candidate ratings.</p>
      <div className="plain-list">
        {cases.map((item) => (
          <article className="divider" key={item.id}>
            <h3>{item.title}</h3>
            <p className="small muted">{item.rubricVersion.rubric.domain.name} · {item.rubricVersion.rubric.title} v{item.rubricVersion.number}</p>
            <p>{item.exactAgreement === null ? `${item.reviewerCount} of 2 reviews needed to compare scores` : `${item.exactAgreement}% exact agreement across ${item.reviewerCount} independent reviewers`}</p>
            {item.breakdown.length > 0 && (
              <details>
                <summary>Compare criteria for {item.title}</summary>
                <p className="small muted">Start with the widest gaps. Compare the scoring examples for those criteria before the next review.</p>
                <dl>
                  {item.breakdown.map(({ id, title, matches, pairs, gap }) => (
                    <div className="divider" key={id}>
                      <dt><strong>{title}</strong></dt>
                      <dd style={{ margin: 0 }}>{matches} of {pairs} {pairs === 1 ? "pair" : "pairs"} agreed · {gap === 0 ? "No gap" : `Largest gap of ${gap} ${gap === 1 ? "point" : "points"}`}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}
          </article>
        ))}
      </div>
      {!published.length ? <p className="small muted">Publish a rubric version before adding a calibration case.</p> : (
        <details className="divider">
          <summary>Create calibration case</summary>
          <ActionForm action={createCalibrationCase}>
            <label>Published rubric<select name="rubricVersionId" required defaultValue=""><option disabled value="">Choose version</option>{published.map((item) => <option key={item.id} value={item.id}>{item.rubric.domain.name} · {item.rubric.title} v{item.number}</option>)}</select></label>
            <label>Case title<input name="title" required minLength={2} maxLength={100} /></label>
            <label>Scenario<textarea name="scenario" required minLength={20} maxLength={3000} /></label>
            <ActionSubmit pendingLabel="Creating…">Create case</ActionSubmit>
          </ActionForm>
        </details>
      )}
    </section>
  );
}
