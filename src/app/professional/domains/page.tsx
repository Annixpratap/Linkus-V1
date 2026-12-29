import Link from "next/link";
import { currentUser } from "@/lib/session";
import { catalog, catalogCount } from "@/features/catalog/service";
import { professionalDashboard } from "@/features/professionals/service";
import { apply } from "@/app/actions";
import { ActionForm, ActionSubmit } from "@/app/action-form";
import styles from "../page.module.css";

const applicationStates: Record<string, string> = {
  APPROVED: "Approved",
  PENDING: "Awaiting review",
  REJECTED: "Not approved",
};

const applicationExplanations: Record<string, string> = {
  APPROVED: "You can publish interview slots and evaluate completed interviews in this domain.",
  PENDING: "An administrator is reviewing your application. You can’t interview or evaluate in this domain until it is approved.",
  REJECTED: "You can’t interview or evaluate in this domain.",
};

export default async function ProfessionalDomains({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const u = await currentUser();
  const page = Math.max(1, Math.min(10000, Math.floor(Number((await searchParams).page) || 1)));
  const [applications, domains, totalDomains] = await Promise.all([
    professionalDashboard(u.id),
    catalog(page),
    catalogCount(),
  ]);
  const available = domains.filter((d) => !applications.some((a) => a.domainId === d.id));
  const hasDomainPages = page > 1 || page * 50 < totalDomains;

  return (
    <>
      <section aria-labelledby="applications-heading" className={styles.section}>
        <h2 id="applications-heading">Your applications</h2>
        {!applications.length ? (
          <p className="muted">
            You haven’t applied yet. Start with the engineering domain you
            know best, such as Frontend, Backend, Java, DSA or Machine
            Learning.
          </p>
        ) : (
          <div>
            {applications.map((a) => (
              <article className={styles.application} key={a.id}>
                <div className={styles.applicationHead}>
                  <h3>{a.domain.name}</h3>
                  <span className={`${styles.applicationState} ${a.status === "REJECTED" ? styles.rejected : ""}`}>
                    {applicationStates[a.status] ?? "Status unavailable"}
                  </span>
                </div>
                <p className="small muted">
                  {a.years} years of experience ·{" "}
                  <a href={a.profileUrl} rel="noreferrer" target="_blank">
                    Submitted profile
                  </a>
                </p>
                <p className="small">{applicationExplanations[a.status] ?? ""}</p>
                {a.reason && (
                  <p className="small review-reason">
                    <strong>Review reason:</strong> {a.reason}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="apply-heading" className={styles.section}>
        <h2 id="apply-heading">Apply as an interviewer</h2>
        {available.length ? (
          <details open={!applications.length}>
            <summary>{applications.length ? "Apply for another domain" : "Application form"}</summary>
            <ActionForm action={apply} className={styles.applyForm}>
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
                <input name="profileUrl" type="url" placeholder="https://…" required />
              </label>
              <label>
                Supporting references
                <textarea
                  name="references"
                  minLength={10}
                  maxLength={3000}
                  placeholder="Engineering roles, systems you have reviewed, or people who can confirm your experience…"
                  required
                />
              </label>
              <p className="small muted">Only Linkus administrators can read your references.</p>
              <ActionSubmit pendingLabel="Submitting…">Submit application</ActionSubmit>
            </ActionForm>
          </details>
        ) : (
          <p className="muted small">
            {hasDomainPages
              ? "You have applied for every domain on this page. Browse another page of domains."
              : "You have applied for every available domain."}
          </p>
        )}
        {hasDomainPages && (
          <div className={styles.pager}>
            {page > 1 && <Link className="button secondary" href={`/professional/domains?page=${page - 1}`}>Previous domains</Link>}
            {page * 50 < totalDomains && <Link className="button secondary" href={`/professional/domains?page=${page + 1}`}>More domains</Link>}
          </div>
        )}
      </section>
    </>
  );
}
