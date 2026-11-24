import { currentUser } from "@/lib/session";
import { catalog } from "@/features/catalog/service";
import { candidateDashboard } from "@/features/assessments/service";
import { beginQuiz } from "@/app/actions";
import Link from "next/link";
export default async function Candidate({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await currentUser();
  const page = Math.max(
    1,
    Math.min(10000, Math.floor(Number((await searchParams).page) || 1)),
  );
  const [domains, attempts] = await Promise.all([
    catalog(),
    candidateDashboard(user.id, page),
  ]);
  return (
    <>
      <p className="eyebrow">Your learning workspace</p>
      <h1>Make your next step count, {user.name.split(" ")[0]}.</h1>
      <p className="lead">
        Study the topics, take a focused quiz, then review the evidence.
      </p>
      <div className="row">
        {page > 1 && (
          <Link href={`/candidate?page=${page - 1}`}>Previous attempts</Link>
        )}
        {attempts.length === 20 && (
          <Link href={`/candidate?page=${page + 1}`}>More attempts</Link>
        )}
      </div>
      <div className="split">
        <div>
          {domains.map((d) => (
            <section className="card" key={d.id}>
              <span className="badge">Domain</span>
              <h2>{d.name}</h2>
              <p className="muted">{d.description}</p>
              <h3>What to study</h3>
              {d.topics.map((t) => (
                <details key={t.id}>
                  <summary>{t.title}</summary>
                  <p className="muted">{t.description}</p>
                </details>
              ))}
              <div className="divider">
                {d.assessments.map((a) =>
                  a.versions.map((v) => (
                    <form action={beginQuiz} key={v.id}>
                      <h3>{a.title}</h3>
                      <p className="small muted">
                        {a.level} · Version {v.number} · 10 questions ·{" "}
                        {v.timeLimitMinutes} minutes
                      </p>
                      <p>
                        One official attempt per version. Each correct answer
                        earns one point; unanswered items earn zero. No negative
                        marking.
                      </p>
                      <input type="hidden" name="versionId" value={v.id} />
                      <button>Start or resume quiz</button>
                    </form>
                  )),
                )}
                {!d.assessments.length && (
                  <p className="muted">
                    Study material is available. Assessments for this domain are
                    coming later.
                  </p>
                )}
              </div>
            </section>
          ))}
        </div>
        <aside>
          <section className="card">
            <h2>Your results & attempts</h2>
            {!attempts.length && (
              <p className="muted">
                Your first result will appear here after you finish an
                assessment.
              </p>
            )}
            {attempts.map((a) => (
              <div className="divider" key={a.id}>
                <h3>{a.version.assessment.title}</h3>
                <p className="small muted">Version {a.version.number}</p>
                {a.result ? (
                  <Link href={`/results/${a.result.id}`}>
                    View result · {a.result.percentage.toFixed(0)}%
                  </Link>
                ) : (
                  <Link href={`/candidate/attempts/${a.id}`}>
                    Resume saved attempt
                  </Link>
                )}
              </div>
            ))}
          </section>
          <div className="notice">
            Sharing is always your choice. Results stay private until you grant
            an employer access.
          </div>
        </aside>
      </div>
    </>
  );
}
