import { ActionForm, ActionSubmit } from "@/app/action-form";
import { submitInterviewEvaluation } from "@/app/actions";
import { EvaluationFields } from "@/app/evaluation-fields";

type Criterion = {
  id: string;
  position: number;
  title: string;
  description: string;
  weight: number;
  anchor0: string;
  anchor1: string;
  anchor2: string;
  anchor3: string;
  anchor4: string;
};

export type EligibleEvaluationSession = {
  id: string;
  startsAt: Date;
  domain: { name: string };
  candidate: { name: string };
  rubricOptions: { id: string; number: number; rubric: { title: string }; criteria: Criterion[] }[];
};

// Each waiting interview renders full rating forms; keep the queue short.
const VISIBLE = 5;

export default function EvaluationWorkbench({
  sessions,
  history,
  className = "divider",
}: {
  className?: string;
  sessions: EligibleEvaluationSession[];
  history: { id: string; status: string; score: unknown; session: { domain: { name: string }; candidate: { name: string } }; rubricVersion: { number: number; rubric: { title: string } } }[];
}) {
  return (
    <section className={className} aria-labelledby="evaluation-workbench-heading">
      <p className="eyebrow">Private reviewer work</p>
      <h2 id="evaluation-workbench-heading">Evaluations to submit</h2>
      <p className="small muted">Describe what the candidate demonstrated and how it supports each rating. Candidates see observations after publication. Employers cannot see them.</p>
      {sessions.length > VISIBLE && <p className="small" role="status">Showing the {VISIBLE} most recent of {sessions.length} completed interviews waiting for your evaluation. Submit these to see the rest.</p>}
      {sessions.length === 0 ? <p className="small muted">No completed sessions are ready for evaluation.</p> : sessions.slice(0, VISIBLE).map((session, index) => {
        const guide = (rubric: (typeof session.rubricOptions)[number], open: boolean) => (
          // One disclosure per scoring guide; the first opens directly.
          <details className="divider" key={rubric.id} open={open}>
            <summary>Evaluate with {rubric.rubric.title}, scoring guide {rubric.number}</summary>
            <ActionForm action={submitInterviewEvaluation} className="divider">
              <input name="sessionId" type="hidden" value={session.id} />
              <input name="rubricVersionId" type="hidden" value={rubric.id} />
              <h4>{rubric.rubric.title} · version {rubric.number}</h4>
              <ol className="plain-list">
                {rubric.criteria.map((criterion) => (
                  <li className="divider" key={criterion.id}>
                    <h4>{criterion.position}. {criterion.title} · {criterion.weight}%</h4>
                    <p className="small muted">{criterion.description}</p>
                    <EvaluationFields id={criterion.id} criterion={criterion} />
                  </li>
                ))}
              </ol>
              <ActionSubmit pendingLabel="Submitting…">Submit private evaluation</ActionSubmit>
            </ActionForm>
          </details>
        );
        const [first, ...others] = session.rubricOptions;
        // One interview open at a time keeps the queue scannable.
        return (
          <details className="divider" key={session.id} open={index === 0}>
            <summary>{session.domain.name} · {session.candidate.name} · interviewed {new Date(session.startsAt).toLocaleDateString("en")}</summary>
            {guide(first, true)}
            {others.length > 0 && (
              <details className="divider">
                <summary>Use another scoring guide ({others.length})</summary>
                {others.map((rubric) => guide(rubric, false))}
              </details>
            )}
          </details>
        );
      })}
      <div className="divider">
        {history.length === 0 ? <p className="small muted">No evaluations have been submitted.</p> : (
          <details>
          <summary>Submitted evaluations ({history.length})</summary>
          <ol className="plain-list">
            {history.map((item) => (
              <li className="divider" key={item.id}>
                <strong>{item.session.domain.name} · {item.session.candidate.name}</strong>
                <p className="small muted">{item.rubricVersion.rubric.title} v{item.rubricVersion.number} · {item.status === "PUBLISHED" ? `Published · ${Number(item.score).toFixed(2)} / 100` : "Submitted · awaiting administrator review"}</p>
              </li>
            ))}
          </ol>
          </details>
        )}
      </div>
    </section>
  );
}
