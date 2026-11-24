import { currentUser } from "@/lib/session";
import { employerResults } from "@/features/results/service";
import Link from "next/link";
export default async function Employer({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const u = await currentUser();
  const page = Math.max(
    1,
    Math.min(10000, Math.floor(Number((await searchParams).page) || 1)),
  );
  const results = await employerResults(u.id, page);
  return (
    <>
      <p className="eyebrow">Employer workspace</p>
      <h1>Evidence, shared with you.</h1>
      <p className="lead">
        Review individual results that candidates have chosen to share with your
        organization.
      </p>
      {!results.length ? (
        <section className="card">
          <h2>No shared results yet</h2>
          <p>
            Results appear here when a candidate grants your organization access
            and your membership is active.
          </p>
        </section>
      ) : (
        <div className="grid">
          {results.map((r) => (
            <section
              className="card"
              key={`${r.resultId}-${r.organization.name}`}
            >
              <span className="badge">{r.organization.name}</span>
              <h2>{r.displayName}</h2>
              <p className="stat">{r.result.percentage.toFixed(0)}%</p>
              <Link href={`/results/${r.resultId}`}>
                Review assessment evidence
              </Link>
            </section>
          ))}
        </div>
      )}
      <div className="row">
        {page > 1 && (
          <Link href={`/employer?page=${page - 1}`}>Previous page</Link>
        )}
        {results.length === 20 && (
          <Link href={`/employer?page=${page + 1}`}>Next page</Link>
        )}
      </div>
    </>
  );
}
