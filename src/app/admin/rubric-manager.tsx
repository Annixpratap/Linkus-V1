import { projectRubric } from "@/features/interviews/project-rubric";
import { ActionForm, ActionSubmit } from "@/app/action-form";
import { createRubric, createRubricRevision, publishRubric, updateRubricDraft } from "@/app/actions";

type Criterion = {
  title: string;
  description: string;
  weight: number;
  anchor0: string;
  anchor1: string;
  anchor2: string;
  anchor3: string;
  anchor4: string;
};

export type RubricData = {
  id: string;
  title: string;
  domain: { name: string };
  versions: { id: string; number: number; status: string; publishedAt: Date | null; criteria: Criterion[] }[];
};

const exampleCriteria = JSON.stringify(projectRubric, null, 2);

function criteriaJson(criteria: Criterion[]) {
  return JSON.stringify(criteria.map((item) => ({
    title: item.title,
    description: item.description,
    weight: item.weight,
    anchors: [item.anchor0, item.anchor1, item.anchor2, item.anchor3, item.anchor4],
  })), null, 2);
}

export default function RubricManager({
  domains,
  rubrics,
}: {
  domains: { id: string; name: string }[];
  rubrics: RubricData[];
}) {
  return (
    <section className="card" aria-labelledby="rubric-manager-heading">
      <h2 id="rubric-manager-heading">Interview rubrics</h2>
      <p className="small muted">Published versions cannot be edited. Weights must total 100; each criterion needs anchors for ratings 0 through 4.</p>

      <div className="divider">
        <h3>Create a draft rubric</h3>
        {domains.length > 0 ? (
          <ActionForm action={createRubric}>
            <label>
              Domain
              <select name="domainId" required defaultValue="">
                <option disabled value="">Choose a domain</option>
                {domains.map((domain) => <option key={domain.id} value={domain.id}>{domain.name}</option>)}
              </select>
            </label>
            <label>
              Rubric title
              <input name="title" maxLength={100} minLength={2} required />
            </label>
            <label>
              Criteria JSON · Project review template (editable)
              <textarea name="criteria" rows={12} defaultValue={exampleCriteria} required />
            </label>
            <p className="small muted">Each item uses title, description, positive weight, and an `anchors` array with exactly five descriptions.</p>
            <ActionSubmit pendingLabel="Creating…">Create draft</ActionSubmit>
          </ActionForm>
        ) : <p className="small muted">Create a domain before authoring a rubric.</p>}
      </div>

      {!rubrics.length ? <p className="small muted">No interview rubrics have been created.</p> : rubrics.map((rubric) => {
        const latest = rubric.versions[0];
        return (
          <article className="divider" key={rubric.id}>
            <p className="eyebrow">{rubric.domain.name}</p>
            <h3>{rubric.title}</h3>
            {rubric.versions.map((version) => (
              <section className="divider" key={version.id}>
                <div className="row">
                  <h4 style={{ margin: 0 }}>Version {version.number}</h4>
                  <span className={`badge ${version.status === "PUBLISHED" ? "badge-success" : "badge-warning"}`}>{version.status}</span>
                </div>
                <p className="small muted">{version.criteria.length} criteria · {version.criteria.reduce((sum, criterion) => sum + criterion.weight, 0)} total weight</p>
                <ol className="plain-list">
                  {version.criteria.map((criterion) => (
                    <li className="divider" key={`${version.id}-${criterion.title}`}>
                      <strong>{criterion.title}</strong> · {criterion.weight}%
                      <p className="small muted">0: {criterion.anchor0} · 4: {criterion.anchor4}</p>
                    </li>
                  ))}
                </ol>
                {version.status === "DRAFT" && (
                  <>
                    <ActionForm action={updateRubricDraft}>
                      <input name="versionId" type="hidden" value={version.id} />
                      <label>Replace draft criteria JSON<textarea name="criteria" rows={12} defaultValue={criteriaJson(version.criteria)} required /></label>
                      <ActionSubmit className="secondary" pendingLabel="Saving…">Save draft criteria</ActionSubmit>
                    </ActionForm>
                    <ActionForm action={publishRubric}>
                      <input name="versionId" type="hidden" value={version.id} />
                      <ActionSubmit pendingLabel="Publishing…">Publish version</ActionSubmit>
                    </ActionForm>
                  </>
                )}
              </section>
            ))}
            {latest?.status === "PUBLISHED" && (
              <ActionForm action={createRubricRevision}>
                <input name="rubricId" type="hidden" value={rubric.id} />
                <ActionSubmit className="secondary" pendingLabel="Creating…">Create next draft version</ActionSubmit>
              </ActionForm>
            )}
          </article>
        );
      })}
    </section>
  );
}
