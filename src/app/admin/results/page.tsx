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
  const results = await reviewResults(u.id, page);
  return (
    <>
      <p className="eyebrow">Administration</p>
      <h1>Published result review</h1>
      <p className="lead">
        Inspect scoring evidence. Corrections must be new audited revisions with
        fresh sharing grants; correction publishing is deferred beyond Phase 1.
      </p>
      {!results.length && <p>No results have been submitted.</p>}
      {results.map((r) => (
        <section className="card" key={r.id}>
          <span className="badge">{r.published ? "Published" : "Private"}</span>
          <h2>
            {r.attempt.user.name} · {r.attempt.version.assessment.title}
          </h2>
          <p>
            {r.percentage.toFixed(0)}% · {r.points}/{r.maxPoints} · Version{" "}
            {r.attempt.version.number} · {r.createdAt.toISOString()}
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
                    <td>{topic}</td>
                    <td>
                      {b.correct}/{b.total}
                    </td>
                    <td>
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
          <Link href={`/admin/results?page=${page - 1}`}>Previous page</Link>
        )}
        {results.length === 20 && (
          <Link href={`/admin/results?page=${page + 1}`}>Next page</Link>
        )}
      </div>
    </>
  );
}
