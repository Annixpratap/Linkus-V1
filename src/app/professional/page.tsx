import { currentUser } from "@/lib/session";
import { catalog } from "@/features/catalog/service";
import { professionalDashboard } from "@/features/professionals/service";
import { apply } from "@/app/actions";
export default async function Professional() {
  const u = await currentUser();
  const [applications, domains] = await Promise.all([
    professionalDashboard(u.id),
    catalog(),
  ]);
  const available = domains.filter(
    (d) => !applications.some((a) => a.domainId === d.id),
  );
  return (
    <>
      <p className="eyebrow">Professional workspace</p>
      <h1>Bring your experience to the table.</h1>
      <p className="lead">
        Apply to review candidates in your area of expertise. Each domain
        requires separate approval.
      </p>
      <div className="split">
        <section className="card">
          <h2>Your applications</h2>
          {!applications.length && (
            <p className="muted">
              You haven’t applied yet. Start with the domain you know best.
            </p>
          )}
          {applications.map((a) => (
            <article className="divider" key={a.id}>
              <span className="badge">{a.status}</span>
              <h3>{a.domain.name}</h3>
              <p>{a.years} years of experience</p>
              {a.reason && (
                <p>
                  <strong>Review reason:</strong> {a.reason}
                </p>
              )}
              <p className="small muted">
                {a.status === "APPROVED"
                  ? "Approved for this domain. Interview scheduling will be available in Phase 2."
                  : "Your application does not grant interview or scoring permissions."}
              </p>
            </article>
          ))}
        </section>
        <aside className="card">
          <h2>Apply as an interviewer</h2>
          {available.length ? (
            <form action={apply}>
              <label htmlFor="application-domain">Domain</label>
              <select id="application-domain" name="domainId">
                {available.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <label>
                Years of relevant experience
                <input name="years" type="number" min={0} max={60} required />
              </label>
              <label>
                Professional profile URL
                <input
                  name="profileUrl"
                  type="url"
                  placeholder="https://…"
                  required
                />
              </label>
              <label>
                Supporting references
                <textarea
                  name="references"
                  minLength={10}
                  maxLength={3000}
                  required
                />
              </label>
              <p className="small muted">
                Visible to administrators only. Use synthetic references in this
                demo.
              </p>
              <button>Submit application</button>
            </form>
          ) : (
            <p>
              You have applied for all available domains. Review status appears
              alongside each application.
            </p>
          )}
        </aside>
      </div>
    </>
  );
}
