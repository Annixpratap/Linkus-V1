import { ActionForm, ActionSubmit } from "@/app/action-form";
import { submitCalibrationReview } from "@/app/actions";

type Case = {
  id: string; title: string; scenario: string;
  rubricVersion: { id: string; number: number; rubric: { title: string; domain: { name: string } }; criteria: { id: string; title: string; description: string; weight: number; anchor0: string; anchor1: string; anchor2: string; anchor3: string; anchor4: string }[] };
};

export default function CalibrationWorkbench({ cases, className = "divider" }: { cases: Case[]; className?: string }) {
  return (
    <section className={className} aria-labelledby="calibration-workbench-heading">
      <p className="eyebrow">Private practice review</p>
      <h2 id="calibration-workbench-heading">Calibration cases</h2>
      <p className="small muted">Rate the shared synthetic scenario independently. Your ratings are private and used only for descriptive agreement measurement.</p>
      {!cases.length ? <p className="small muted">No calibration cases are currently available for your approved domains.</p> : (() => {
        const entry = (item: (typeof cases)[number], open: boolean) => (
        <details className="divider" key={item.id} open={open}>
          <summary><strong>{item.title}</strong> · {item.rubricVersion.rubric.domain.name} · {item.rubricVersion.rubric.title}, scoring guide {item.rubricVersion.number}</summary>
          <p>{item.scenario}</p>
          <ActionForm action={submitCalibrationReview}>
            <input name="caseId" type="hidden" value={item.id} />
            {item.rubricVersion.criteria.map((criterion) => (
              <fieldset className="divider" key={criterion.id}>
                <legend><strong>{criterion.title}</strong> · {criterion.weight}%</legend>
                <p className="small muted">{criterion.description}</p>
                <input name="criterionId" type="hidden" value={criterion.id} />
                <label>Rating<select name={`rating:${criterion.id}`} required defaultValue=""><option disabled value="">Choose 0–4</option>{[0, 1, 2, 3, 4].map((rating) => <option key={rating} value={rating}>{rating} — {[criterion.anchor0, criterion.anchor1, criterion.anchor2, criterion.anchor3, criterion.anchor4][rating]}</option>)}</select></label>
              </fieldset>
            ))}
            <ActionSubmit pendingLabel="Submitting…">Submit calibration</ActionSubmit>
          </ActionForm>
        </details>
        );
        // One case open at a time keeps a long queue scannable.
        const [first, ...rest] = cases;
        return <>
          {entry(first, true)}
          {rest.length > 0 && <details className="divider"><summary>More calibration cases ({rest.length})</summary>{rest.map((item) => entry(item, false))}</details>}
        </>;
      })()}
    </section>
  );
}
