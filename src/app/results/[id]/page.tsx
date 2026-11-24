import { currentUser } from "@/lib/session";
import { readResult, sharingOptions } from "@/features/results/service";
import { shareResult } from "@/app/actions";
import { notFound } from "next/navigation";
import { AccessError } from "@/features/identity/service";
export default async function Result({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const u = await currentUser();
  const { id } = await params;
  const r = await readResult(u.id, id).catch((e) => {
    if (e instanceof AccessError) notFound();
    throw e;
  });
  const organizations = r.owner ? await sharingOptions(u.id, id) : [];
  const breakdown = r.breakdown as Record<
    string,
    { correct: number; total: number; points: number; maxPoints: number }
  >;
  return (
    <>
      <p className="eyebrow">Assessment evidence</p>
      <h1>{r.title}</h1>
      <p className="lead">
        {r.displayName} · {r.domain} · {r.level}
      </p>
      <div className="split">
        <div>
          <section className="card">
            <span className="badge">Published result</span>
            <div className="score">{r.percentage.toFixed(0)}%</div>
            <p>
              {r.points} of {r.maxPoints} points
            </p>
            <p className="muted">
              {r.type} · Version {r.version} ·{" "}
              {new Date(r.date).toLocaleDateString("en-GB", {
                timeZone: "UTC",
              })}{" "}
              (UTC)
            </p>
            <h2>Topic breakdown</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Topic</th>
                    <th>Correct</th>
                    <th>Points</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(breakdown).map(([topic, b]) => (
                    <tr key={topic}>
                      <td>{topic}</td>
                      <td>
                        {b.correct} / {b.total}
                      </td>
                      <td>
                        {b.points} / {b.maxPoints}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <div className="notice">
            This score measures performance on the listed beginner quiz topics.
            It does not guarantee readiness for a role. Compare only compatible
            domains, levels, types and versions. Hiring decisions remain with
            people.
          </div>
        </div>
        <aside>
          {r.owner ? (
            <section className="card">
              <h2>Control who sees this</h2>
              <p className="muted">
                Share this result and an agreed display name with a specific
                organization. Raw answers are never shared.
              </p>
              {organizations.map((o) => (
                <form action={shareResult} key={o.id} className="divider">
                  <h3>{o.name}</h3>
                  <span className="badge">
                    {o.shares.length ? "Shared" : "Private"}
                  </span>
                  <input type="hidden" name="resultId" value={r.id} />
                  <input type="hidden" name="organizationId" value={o.id} />
                  <label>
                    Display name
                    <input
                      name="displayName"
                      defaultValue={o.shares[0]?.displayName ?? r.displayName}
                      minLength={2}
                      maxLength={100}
                      required
                    />
                  </label>
                  <button
                    name="grant"
                    value={o.shares.length ? "false" : "true"}
                    className={o.shares.length ? "secondary" : ""}
                  >
                    {o.shares.length ? "Revoke access" : "Share result"}
                  </button>
                </form>
              ))}
            </section>
          ) : (
            <section className="card">
              <h2>Shared with your organization</h2>
              <p>
                The candidate granted access to this specific result. Access can
                be revoked at any time.
              </p>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
