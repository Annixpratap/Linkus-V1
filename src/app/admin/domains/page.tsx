import { currentUser } from "@/lib/session";
import { requireRole } from "@/features/identity/service";
import { catalog, catalogCount } from "@/features/catalog/service";
import { domain } from "@/app/actions";
import Link from "next/link";
import { ActionForm, ActionSubmit } from "@/app/action-form";

export default async function Domains({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const u = await currentUser();
  await requireRole(u.id, "ADMIN");
  const page = Math.max(1, Math.min(10000, Math.floor(Number((await searchParams).page) || 1)));
  const [domains, totalDomains] = await Promise.all([catalog(page), catalogCount()]);
  return (
    <>
      <div className="row" style={{ marginBottom: 8 }}>
        <div>
          <p className="eyebrow">Administration</p>
          <h1>Domain catalog</h1>
        </div>
        <Link className="button secondary" href="/admin">
          ← Back to admin
        </Link>
      </div>
      <p className="lead">
        Configure engineering tracks and high-level domain descriptions shown to
        candidates and interviewer applicants.
      </p>

      <div className="grid">
        {domains.map((d) => (
          <ActionForm className="card" action={domain} key={d.id}>
            <span className="badge mono">{d.id}</span>
            <input type="hidden" name="id" value={d.id} />
            <label>
              Name
              <input
                name="name"
                defaultValue={d.name}
                minLength={2}
                maxLength={100}
                required
              />
            </label>
            <label>
              Description
              <textarea
                name="description"
                defaultValue={d.description}
                minLength={5}
                maxLength={2000}
                required
              />
            </label>
            <ActionSubmit className="secondary" pendingLabel="Updating…">Update domain</ActionSubmit>
          </ActionForm>
        ))}
      </div>

      {!domains.length && totalDomains > 0 && <p className="muted">No domains on page {page}. Return to an earlier page.</p>}
      {(page > 1 || page * 50 < totalDomains) && (
        <div className="row" style={{ marginBottom: 24 }}>
          {page > 1 && <Link className="button secondary" href={`/admin/domains?page=${page - 1}`}>Previous domains</Link>}
          {page * 50 < totalDomains && <Link className="button secondary" href={`/admin/domains?page=${page + 1}`}>More domains</Link>}
        </div>
      )}

      <ActionForm className="card" action={domain} style={{ maxWidth: 640 }}>
        <h2>Add a domain</h2>
        <label>
          Name
          <input name="name" minLength={2} maxLength={100} required />
        </label>
        <label>
          Description
          <textarea
            name="description"
            minLength={5}
            maxLength={2000}
            required
          />
        </label>
        <ActionSubmit pendingLabel="Creating…">Create domain</ActionSubmit>
      </ActionForm>
    </>
  );
}
