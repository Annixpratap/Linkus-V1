import { currentUser } from "@/lib/session";
import { adminDashboard } from "@/features/administration/service";
import { privacyIntakeAvailable } from "@/features/privacy/service";
import { recuse, review, topic, draft, newQuiz, provision, revokeMember } from "@/app/actions";
import Link from "next/link";
import { ActionForm, ActionSubmit } from "@/app/action-form";
import { approvedOpenAvailabilityForOperator, pendingNoShowReviews, pendingReassignments } from "@/features/interviews/service";
import NoShowReviewQueue from "./no-show-review";
import ReassignmentQueue from "./reassignment-queue";
import RubricManager from "./rubric-manager";
import EvaluationReview from "./evaluation-review";
import ConflictReview from "./conflict-review";
import CalibrationManager from "./calibration-manager";
import EvaluationCorrections from "./evaluation-corrections";
import { adminInterviewRubrics } from "@/features/interviews/rubrics";
import { submittedInterviewEvaluations } from "@/features/interviews/evaluations";
import { adminCalibrationCases, pendingInterviewConflicts, publishedEvaluationsForCorrection } from "@/features/interviews/review";

const statusBadge: Record<string, string> = {
  APPROVED: "badge-success",
  PUBLISHED: "badge-success",
  PENDING: "badge-warning",
  DRAFT: "badge-warning",
  REJECTED: "badge-danger",
};

function QuestionFields() {
  return (
    <>
      <label>
        Minutes
        <input
          name="minutes"
          type="number"
          min={1}
          max={180}
          defaultValue={20}
          required
        />
      </label>
      <label>
        Question JSON
        <textarea
          name="questions"
          className="mono small"
          required
          placeholder={
            '[{"text":"Question?","topic":"Basics","options":["A","B","C","D"],"correctIndex":0}]'
          }
        />
      </label>
    </>
  );
}

export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const u = await currentUser();
  const page = Math.max(
    1,
    Math.min(10000, Math.floor(Number((await searchParams).page) || 1)),
  );
  const [data, noShowReviews, reassignmentItems, openSlots, rubrics, submittedEvaluations, conflicts, calibrationCases, correctionItems] = await Promise.all([
    adminDashboard(u.id, page),
    pendingNoShowReviews(u.id),
    pendingReassignments(u.id),
    approvedOpenAvailabilityForOperator(u.id),
    adminInterviewRubrics(u.id),
    submittedInterviewEvaluations(u.id),
    pendingInterviewConflicts(u.id),
    adminCalibrationCases(u.id),
    publishedEvaluationsForCorrection(u.id),
  ]);

  const hasMore = page * 20 < Math.max(data.applicationCount, data.auditCount, data.membershipCount);

  return (
    <>
      <div className="row" style={{ marginBottom: 8 }}>
        <div>
          <p className="eyebrow">Platform administration</p>
          <h1>Review with a clear record.</h1>
        </div>
        <div className="row-start">
          {privacyIntakeAvailable && (
            <Link className="button secondary" href="/admin/privacy">
              Privacy queue
            </Link>
          )}
          <Link className="button secondary" href="/admin/domains">
            Manage domains
          </Link>
          <Link className="button secondary" href="/admin/results">
            Review published results
          </Link>
          <Link className="button secondary" href="/admin/metrics">Workflow measures</Link>
        </div>
      </div>
      <p className="lead">
        Manage interviewer verification, engineering domains and syllabi,
        versioned assessments, employer provisioning, and audit trails.
      </p>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Engineering domains</div>
          <div className="kpi-value">{data.domains.length}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Pending applications</div>
          <div className="kpi-value">{data.pendingApplicationCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active employer seats</div>
          <div className="kpi-value">{data.activeMembershipCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Audit events</div>
          <div className="kpi-value">{data.auditCount}</div>
        </div>
      </div>

      <NoShowReviewQueue items={noShowReviews.map((session) => ({
        id: session.id,
        startsAt: session.startsAt.toISOString(),
        domainName: session.domain.name,
        candidateName: session.candidate.name,
        interviewerName: session.interviewer.name,
      }))} />
      <ConflictReview items={conflicts} />
      <ReassignmentQueue
        items={reassignmentItems.map((session) => ({
          id: session.id,
          startsAt: session.startsAt.toISOString(),
          domainName: session.domain.name,
          candidateName: session.candidate.name,
        }))}
        slots={openSlots.map((slot) => ({
          id: slot.id,
          startsAt: slot.startsAt.toISOString(),
          timeZone: slot.timeZone,
          domainName: slot.domainName,
          interviewerName: slot.interviewerName,
        }))}
      />
      <RubricManager
        domains={data.domains.map((domain) => ({ id: domain.id, name: domain.name }))}
        rubrics={rubrics}
      />
      <EvaluationReview items={submittedEvaluations} />
      <EvaluationCorrections items={correctionItems} />
      <CalibrationManager cases={calibrationCases} rubrics={rubrics.flatMap((rubric) => rubric.versions.map((version) => ({ ...version, rubric: { title: rubric.title, domain: rubric.domain } })))} />

      <section className="card">
        <h2>Interviewer applications</h2>
        {!data.applications.length && (
          <p className="muted small" style={{ marginBottom: 0 }}>
            {data.applicationCount === 0 ? "No applications to review." : `No applications on page ${page}. Browse an earlier page.`}
          </p>
        )}
        {data.applications.map((a) => (
          <div className="divider" role="group" aria-label={`${a.user.name} · ${a.domain.name}`} key={a.id}>
            <div className="row" style={{ marginBottom: 6 }}>
              <h3 style={{ margin: 0 }}>
                {a.user.name} · {a.domain.name}
              </h3>
              <span
                className={`badge ${statusBadge[a.status] ?? ""}`}
                style={{ margin: 0 }}
              >
                {a.status}
              </span>
            </div>
            <p className="small muted">
              {a.years} years ·{" "}
              {a.profileUrl ? <a href={a.profileUrl} rel="noreferrer" target="_blank">Professional profile</a> : "Profile removed"}
            </p>
            <p className="small">{a.references}</p>
            {a.reason && (
              <p className="small muted">Last reason: {a.reason}</p>
            )}
            {a.recusals.length > 0 && (
              <p className="small muted">
                Stepped aside: {a.recusals.map((r) => r.reviewer.name).join(", ")}
              </p>
            )}
            {a.userId === u.id || a.recusals.some((r) => r.reviewerId === u.id) ? (
              <p className="notice">
                Another administrator must decide this application.
              </p>
            ) : (
              <>
                <ActionForm action={review}>
                  <input type="hidden" name="id" value={a.id} />
                  <label>
                    Decision reason
                    <input name="reason" minLength={5} maxLength={1000} required />
                  </label>
                  <div className="row-start">
                    <ActionSubmit name="status" value="APPROVED" pendingLabel="Saving…">
                      Approve application
                    </ActionSubmit>
                    <ActionSubmit className="secondary" name="status" value="REJECTED" pendingLabel="Saving…">
                      Reject application
                    </ActionSubmit>
                  </div>
                </ActionForm>
                <details>
                  <summary>I have a conflict of interest</summary>
                  <ActionForm action={recuse}>
                    <input type="hidden" name="id" value={a.id} />
                    <p className="small muted">
                      Use this if you know or work with the applicant. You
                      cannot undo it, and another administrator will decide.
                    </p>
                    <label>
                      Private reason
                      <input name="reason" minLength={10} maxLength={1000} required />
                    </label>
                    <ActionSubmit className="secondary" pendingLabel="Saving…">
                      Step aside
                    </ActionSubmit>
                  </ActionForm>
                </details>
              </>
            )}
          </div>
        ))}
      </section>

      <div className="grid-2">
        <section className="card">
          <h2>Assessment versions</h2>
          {data.assessments.map((a) => (
            <div key={a.id} className="divider" style={{ marginTop: 14, paddingTop: 14 }}>
              <div className="row" style={{ marginBottom: 6 }}>
                <h3 style={{ margin: 0 }}>{a.title}</h3>
                <span className="badge" style={{ margin: 0 }}>
                  {a.level}
                </span>
              </div>
              <div className="row-start" style={{ marginTop: 8 }}>
                {a.versions.map((v) => (
                  <Link
                    key={v.id}
                    href={`/admin/versions/${v.id}`}
                    className={`badge ${statusBadge[v.status] ?? ""}`}
                    style={{ textDecoration: "none" }}
                  >
                    Version {v.number} · {v.status}
                  </Link>
                ))}
              </div>
            </div>
          ))}
          {!data.domains.length && <p className="muted small">Add a domain before creating a quiz.</p>}
          {data.domains.length > 0 && <details className="divider" style={{ marginTop: 18 }}>
            <summary>Create a quiz</summary>
            <p className="small muted">
              The quiz starts as a draft. Candidates see it after you review
              and publish its ten questions.
            </p>
            <ActionForm action={newQuiz}>
              <label>
                Domain
                <select name="domainId" required defaultValue="">
                  <option value="" disabled>Choose a domain</option>
                  {data.domains.map((d) => (
                    <option value={d.id} key={d.id}>{d.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Quiz title
                <input name="title" minLength={3} maxLength={100} required />
              </label>
              <label>
                Level
                <select name="level" defaultValue="Beginner">
                  <option>Beginner</option>
                  <option>Intermediate</option>
                  <option>Advanced</option>
                </select>
              </label>
              <QuestionFields />
              <ActionSubmit pendingLabel="Creating quiz…">Create quiz</ActionSubmit>
            </ActionForm>
          </details>}
          {data.assessments.length > 0 && <details className="divider" style={{ marginTop: 18 }}>
            <summary>Create a draft version</summary>
            <p className="small muted">
              Import a reviewed question array: text, topic, four options, and
              correctIndex (0–3). Publish only after reviewing all ten
              questions.
            </p>
            <ActionForm action={draft}>
              <label>
                Assessment
                <select name="assessmentId">
                  {data.assessments.map((a) => (
                    <option value={a.id} key={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </label>
              <QuestionFields />
              <ActionSubmit pendingLabel="Creating draft…">Create draft</ActionSubmit>
            </ActionForm>
          </details>}
        </section>

        <section className="card">
          <h2>Employer access</h2>
          <p className="small muted">
            Provision the invited Clerk or GitHub identity first, then grant
            access to its organization here. Existing local demo accounts can
            also be used during development.
          </p>
          {!data.memberships.length && <p className="muted small">{data.membershipCount === 0 ? "No employer memberships yet." : `No memberships on page ${page}. Browse an earlier page.`}</p>}
          <ActionForm action={provision}>
            <label>
              Organization
              <input
                name="organization"
                minLength={2}
                maxLength={100}
                required
              />
            </label>
            <label>
              Invited account email
              <input name="email" type="email" required />
            </label>
            <ActionSubmit pendingLabel="Granting access…">Grant employer access</ActionSubmit>
          </ActionForm>
          {data.memberships.map((m) => (
            <ActionForm
              action={revokeMember}
              className="divider row"
              key={`${m.userId}-${m.organizationId}`}
            >
              <div>
                <div style={{ fontWeight: 600 }}>{m.user.name}</div>
                <div className="small muted">{m.organization.name}</div>
              </div>
              <div className="row-start">
                <span
                  className={`badge ${m.active ? "badge-success" : "badge-danger"}`}
                  style={{ margin: 0 }}
                >
                  {m.active ? "Active" : "Revoked"}
                </span>
                <input type="hidden" name="memberId" value={m.userId} />
                <input
                  type="hidden"
                  name="organizationId"
                  value={m.organizationId}
                />
                {m.active && (
                  <ActionSubmit className="danger-btn" pendingLabel="Revoking…">Revoke membership</ActionSubmit>
                )}
              </div>
            </ActionForm>
          ))}
        </section>
      </div>

      <section className="card">
        <h2>Syllabus topics</h2>
        {data.domains.map((d) => (
          <details key={d.id}>
            <summary>
              {d.name} ({d.topics.length} topics)
            </summary>
            {d.topics.map((t) => (
              <ActionForm action={topic} key={t.id} className="divider">
                <input name="id" type="hidden" value={t.id} />
                <input name="domainId" type="hidden" value={d.id} />
                <label>
                  Title
                  <input
                    name="title"
                    defaultValue={t.title}
                    required
                    minLength={2}
                  />
                </label>
                <label>
                  Study guidance
                  <textarea
                    name="description"
                    defaultValue={t.description}
                    required
                    minLength={5}
                  />
                </label>
                <ActionSubmit className="secondary" pendingLabel="Saving…">Save topic</ActionSubmit>
              </ActionForm>
            ))}
          </details>
        ))}
        <details className="divider" style={{ marginTop: 18 }}>
          <summary>Add topic</summary>
          <ActionForm action={topic}>
            <label>
              Domain
              <select name="domainId">
                {data.domains.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Title
              <input name="title" required minLength={2} />
            </label>
            <label>
              Study guidance
              <textarea name="description" required minLength={5} />
            </label>
            <ActionSubmit pendingLabel="Adding…">Add topic</ActionSubmit>
          </ActionForm>
        </details>
      </section>

      <section className="card">
        <h2>Audit history</h2>
        {!data.audits.length && <p className="muted small">{data.auditCount === 0 ? "No audit events yet." : `No audit events on page ${page}. Browse an earlier page.`}</p>}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time (UTC)</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {data.audits.map((a) => (
                <tr key={a.id}>
                  <td className="small mono tabular">
                    {a.createdAt.toISOString()}
                  </td>
                  <td>{a.actor.name}</td>
                  <td>
                    <span className="badge mono" style={{ margin: 0 }}>
                      {a.action}
                    </span>
                  </td>
                  <td className="small">{a.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="row">
        {page > 1 && (
          <Link className="button secondary" href={`/admin?page=${page - 1}`}>
            Previous page
          </Link>
        )}
        {hasMore && (
          <Link className="button secondary" href={`/admin?page=${page + 1}`}>
            Next page
          </Link>
        )}
      </div>
    </>
  );
}
