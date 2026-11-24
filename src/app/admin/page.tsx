import { currentUser } from "@/lib/session";
import { adminDashboard } from "@/features/administration/service";
import { review, topic, draft, provision, revokeMember } from "@/app/actions";
import Link from "next/link";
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
  const data = await adminDashboard(u.id, page);
  return (
    <>
      <p className="eyebrow">Administration</p>
      <h1>Review with a clear record.</h1>
      <div className="row">
        <Link href="/admin/domains">Manage domains</Link>
        <Link href="/admin/results">Review published results</Link>
      </div>
      <p className="lead">
        Manage verification, assessment versions, learning content and employer
        access.
      </p>
      <section className="card">
        <h2>Interviewer applications</h2>
        {!data.applications.length && (
          <p className="muted">No applications to review.</p>
        )}
        {data.applications.map((a) => (
          <form action={review} className="divider" key={a.id}>
            <div className="row">
              <h3>
                {a.user.name} · {a.domain.name}
              </h3>
              <span className="badge">{a.status}</span>
            </div>
            <p>
              {a.years} years ·{" "}
              <a href={a.profileUrl} rel="noreferrer" target="_blank">
                Professional profile
              </a>
            </p>
            <p>{a.references}</p>
            {a.reason && <p>Last reason: {a.reason}</p>}
            <input type="hidden" name="id" value={a.id} />
            <label>
              Decision reason
              <input name="reason" minLength={5} maxLength={1000} required />
            </label>
            <div className="row">
              <button name="status" value="APPROVED">
                Approve application
              </button>
              <button className="secondary" name="status" value="REJECTED">
                Reject application
              </button>
            </div>
          </form>
        ))}
      </section>
      <div className="grid">
        <section className="card">
          <h2>Assessment versions</h2>
          {data.assessments.map((a) => (
            <div key={a.id}>
              <h3>{a.title}</h3>
              {a.versions.map((v) => (
                <p key={v.id}>
                  <Link href={`/admin/versions/${v.id}`}>
                    Version {v.number}
                  </Link>{" "}
                  · <span className="badge">{v.status}</span>
                </p>
              ))}
            </div>
          ))}
          <details className="divider">
            <summary>Create a draft version</summary>
            <p className="small muted">
              Import a reviewed question array: text, topic, four options, and
              correctIndex (0–3). Publish only after reviewing all ten
              questions.
            </p>
            <form action={draft}>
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
                  required
                  placeholder={
                    '[{"text":"Question?","topic":"Basics","options":["A","B","C","D"],"correctIndex":0}]'
                  }
                />
              </label>
              <button>Create draft</button>
            </form>
          </details>
        </section>
        <section className="card">
          <h2>Employer access</h2>
          <form action={provision}>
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
              Member name
              <input name="name" minLength={2} maxLength={100} required />
            </label>
            <label>
              Provisioned email
              <input name="email" type="email" required />
            </label>
            <button>Provision employer</button>
          </form>
          {data.memberships.map((m) => (
            <form
              action={revokeMember}
              className="divider"
              key={`${m.userId}-${m.organizationId}`}
            >
              <p>
                {m.user.name} · {m.organization.name}
                <br />
                <span className="badge">{m.active ? "Active" : "Revoked"}</span>
              </p>
              <input type="hidden" name="memberId" value={m.userId} />
              <input
                type="hidden"
                name="organizationId"
                value={m.organizationId}
              />
              {m.active && (
                <button className="secondary">Revoke membership</button>
              )}
            </form>
          ))}
        </section>
      </div>
      <section className="card">
        <h2>Syllabus topics</h2>
        {data.domains.map((d) => (
          <details key={d.id}>
            <summary>{d.name}</summary>
            {d.topics.map((t) => (
              <form action={topic} key={t.id} className="divider">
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
                <button className="secondary">Save topic</button>
              </form>
            ))}
          </details>
        ))}
        <details className="divider">
          <summary>Add topic</summary>
          <form action={topic}>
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
            <button>Add topic</button>
          </form>
        </details>
      </section>
      <section className="card">
        <h2>Audit history</h2>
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
                  <td className="small">{a.createdAt.toISOString()}</td>
                  <td>{a.actor.name}</td>
                  <td>{a.action}</td>
                  <td>{a.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="row">
        {page > 1 && (
          <Link href={`/admin?page=${page - 1}`}>Previous page</Link>
        )}
        {(data.audits.length === 20 || data.applications.length === 20) && (
          <Link href={`/admin?page=${page + 1}`}>Next page</Link>
        )}
      </div>
    </>
  );
}
