import { currentUser } from "@/lib/session";
import { readResult, sharingOptions } from "@/features/results/service";
import { shareResult } from "@/app/actions";
import { notFound } from "next/navigation";
import { AccessError } from "@/features/identity/service";
import { ActionForm, ActionSubmit } from "@/app/action-form";
import Link from "next/link";
import { quizFeedback } from "@/features/assessments/feedback";
import { employerReturnPath, formatDay, formatScore } from "@/features/recruiting/service";

export default async function Result({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    sharePage?: string;
    grant?: string | string[];
    from?: string | string[];
  }>;
}) {
  const u = await currentUser();
  const { id } = await params;
  const { grant, sharePage: page, from } = await searchParams;
  const r = await readResult(u.id, id, grant).catch((e) => {
    if (e instanceof AccessError) notFound();
    throw e;
  });
  const sharePage = Math.max(1, Math.min(10000, Math.floor(Number(page) || 1)));
  const options = r.owner ? await sharingOptions(u.id, id, sharePage) : { organizations: [], totalCount: 0, sharingExpiresAt: r.sharingExpiresAt, shareable: false };
  const { organizations } = options;
  const breakdown = r.breakdown as Record<
    string,
    { correct: number; total: number; points: number; maxPoints: number }
  >;
  const feedback = quizFeedback(r.points, r.maxPoints, breakdown);

  return (
    <>
      <div className="row" style={{ marginBottom: 8 }}>
        <div>
          <p className="eyebrow">Verified assessment evidence</p>
          <h1>{r.title}</h1>
        </div>
        <Link
          className="button secondary"
          href={r.owner ? "/candidate" : employerReturnPath(from)}
        >
          {r.owner ? "← Back to workspace" : "← Back to candidates"}
        </Link>
      </div>
      <p className="lead">
        {r.displayName} · {r.domain} · {r.level}
      </p>

      <div className="split">
        <div>
          <section className="card">
            <div className="row" style={{ marginBottom: 16 }}>
              <span className={`badge ${r.shareable ? "badge-success" : ""}`} style={{ margin: 0 }}>
                {!r.owner ? "Shared result" : r.shareable ? "Current result" : "Historical result"}
              </span>
              <span className="small muted">
                {r.type} · Version {r.version} ·{" "}
                {formatDay(new Date(r.date))} (UTC)
              </span>
            </div>

            <div className="row" style={{ alignItems: "flex-end", gap: 24 }}>
              <div>
                <div className="score">{formatScore(r.maxPoints ? (r.points * 100) / r.maxPoints : 0)}%</div>
                <p className="muted tabular" style={{ marginBottom: 0 }}>
                  <strong>{r.points}</strong> of {r.maxPoints} points earned
                </p>
              </div>
            </div>
            <div className="progress-track" style={{ marginTop: 12 }} aria-hidden="true">
              <div className="progress-fill" style={{width: `${r.percentage}%`}} />
            </div>
            {r.owner && <section className="divider">
              <p className="eyebrow">Quiz performance</p>
              <h2>{feedback.label}</h2>
              {feedback.review && <p>Start your review with <strong>{feedback.review}</strong>, where you earned the smallest share of available points.</p>}
              <p>{feedback.advice}</p>
              <p className="small muted">This band applies to this quiz version only. It has no effect on your interview score. <Link href="/#evidence">See the rating guide</Link></p>
            </section>}
            <div className="divider">
              <h2>Topic breakdown</h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Topic</th>
                      <th>Accuracy</th>
                      <th>Correct</th>
                      <th>Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(breakdown).map(([topic, b]) => {
                      const pct = b.total > 0 ? (b.correct / b.total) * 100 : 0;
                      return (
                        <tr key={topic}>
                          <td style={{ fontWeight: 600 }}>{topic}</td>
                          <td style={{ minWidth: 130 }}>
                            <div className="progress-track">
                              <div
                                className="progress-fill"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                          <td className="tabular">
                            {b.correct} / {b.total}
                          </td>
                          <td className="tabular">
                            {b.points} / {b.maxPoints}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <div className="notice">
            <strong>Interpretation &amp; limits:</strong> This score measures
            performance on the listed {r.level.toLowerCase()} quiz topics in{" "}
            {r.domain}. It does not guarantee readiness for a specific role.
            Compare only compatible domains, levels, types and versions. Hiring
            decisions remain with people.
          </div>
        </div>

        <aside className="sticky">
          {r.owner ? (
            <section className="card">
              <h2>Control who sees this</h2>
              <p className="small muted">
                Share this published result and an agreed display name with a
                specific organization. Raw answers are never shared.
              </p>
              {!options.shareable && <p className="notice">Employer sharing ended on {new Date(options.sharingExpiresAt).toLocaleDateString("en-GB", { timeZone: "UTC" })} UTC. This remains in your history, but existing employer links no longer grant access.</p>}
              {options.totalCount > 20 && <p className="small muted">Organizations: page {sharePage} of {Math.ceil(options.totalCount / 20)}.</p>}
              {!organizations.length && <p className="small muted">{options.totalCount === 0 ? (options.shareable ? "No active organizations are available for sharing." : "No outstanding permissions.") : "No organizations on this page. Return to an earlier page."}</p>}
              {organizations.map((o) => {
                const isShared = o.shares.length > 0;
                if (!isShared && (!o.active || !options.shareable)) return null;
                return (
                  <ActionForm action={shareResult} key={o.id} className="divider">
                    <div className="row" style={{ marginBottom: 8 }}>
                      <h3 style={{ margin: 0 }}>{o.name}</h3>
                      <span
                        className={`badge ${isShared && o.active && options.shareable ? "badge-success" : ""}`}
                        style={{ margin: 0 }}
                      >
                        {!options.shareable ? "Expired" : !o.active ? "Inactive" : isShared ? "Shared" : "Private"}
                      </span>
                    </div>
                    <input type="hidden" name="resultId" value={r.id} />
                    <input type="hidden" name="organizationId" value={o.id} />
                    {isShared ? (
                      <>
                        <input type="hidden" name="grantId" value={o.shares[0].grantId} />
                        <p className="small muted" style={{overflowWrap:"anywhere"}}>Shared as {o.shares[0].displayName}</p>
                      </>
                    ) : <label>
                      Display name
                      <input
                        name="displayName"
                        defaultValue={r.displayName}
                        minLength={2}
                        maxLength={100}
                        required
                      />
                    </label>}
                    <ActionSubmit
                      name="grant"
                      value={isShared ? "false" : "true"}
                      ariaLabel={`${isShared ? "Revoke access to" : "Share result with"} ${o.name}`}
                      className={isShared ? "secondary" : ""}
                      style={{ width: "100%" }}
                      pendingLabel={isShared ? "Revoking…" : "Sharing…"}
                    >
                      {isShared ? "Revoke access" : "Share result"}
                    </ActionSubmit>
                  </ActionForm>
                );
              })}
              {(sharePage > 1 || sharePage * 20 < options.totalCount) && (
                <div className="row" style={{ marginTop: 16 }}>
                  {sharePage > 1 && <Link className="button secondary" href={`/results/${id}?sharePage=${sharePage - 1}`}>Previous organizations</Link>}
                  {sharePage * 20 < options.totalCount && <Link className="button secondary" href={`/results/${id}?sharePage=${sharePage + 1}`}>More organizations</Link>}
                </div>
              )}
            </section>
          ) : (
            <section className="card">
              <span className="badge badge-success">Verified employer view</span>
              <h2>Shared with {r.organizationName}</h2>
              <p className="small muted" style={{ marginBottom: 0 }}>
                The candidate granted active access to this specific result.
                Access can be revoked at any time and takes effect immediately on
                the next request. Raw answers and private verification evidence
                are excluded.
              </p>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
