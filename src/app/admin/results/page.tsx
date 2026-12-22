import { currentUser } from "@/lib/session";
import { reviewResults } from "@/features/administration/service";
import Link from "next/link";

export default async function Results({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const u = await currentUser();
  const page = Math.max(
    1,
    Math.min(10000, Math.floor(Number((await searchParams).page) || 1)),
  );
  const { results, totalCount } = await reviewResults(u.id, page);
  return (
    <>
      <div className="row" style={{ marginBottom: 8 }}>
        <div>
          <p className="eyebrow">Administration</p>
          <h1>Published result review</h1>
        </div>
        <Link className="button secondary" href="/admin">
          ← Back to admin
        </Link>
      </div>
      <p className="lead">
        Inspect scoring evidence. Corrections must be new audited revisions with
        fresh sharing grants; correction publishing is deferred beyond Phase 1.
      </p>

      {!results.length && (
        <section className="card">
          <p className="muted" style={{ marginBottom: 0 }}>
            {totalCount === 0 ? "No results have been submitted yet." : `No results on page ${page}. Return to an earlier page.`}
          </p>
        </section>
      )}

      {results.map((r) => (
        <section className="card" key={r.id}>
          <div className="row" style={{ marginBottom: 10 }}>
            <span
              className={`badge ${r.published ? "badge-success" : ""}`}
              style={{ margin: 0 }}
            >
              {r.published ? "Published" : "Private"}
            </span>
            <span className="small muted mono tabular">
              Version {r.attempt.version.number} · {r.createdAt.toISOString()}
            </span>
          </div>
          <h2>
            {r.attempt.user.name} · {r.attempt.version.assessment.title}
          </h2>
          <p className="stat" style={{ color: "var(--brand)", marginBottom: 14 }}>
            {r.percentage.toFixed(0)}%{" "}
            <span className="small muted" style={{ fontWeight: 500 }}>
              ({r.points}/{r.maxPoints} points)
            </span>
          </p>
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
                {Object.entries(
                  r.breakdown as Record<
                    string,
                    {
                      correct: number;
                      total: number;
                      points: number;
                      maxPoints: number;
                    }
                  >,
                ).map(([topic, b]) => (
                  <tr key={topic}>
                    <td style={{ fontWeight: 600 }}>{topic}</td>
                    <td className="tabular">
                      {b.correct}/{b.total}
                    </td>
                    <td className="tabular">
                      {b.points}/{b.maxPoints}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <div className="row">
        {page > 1 && (
          <Link
            className="button secondary"
            href={`/admin/results?page=${page - 1}`}
          >
            Previous page
          </Link>
        )}
        {page * 20 < totalCount && (
          <Link
            className="button secondary"
            href={`/admin/results?page=${page + 1}`}
          >
            Next page
          </Link>
        )}
      </div>
    </>
  );
}
