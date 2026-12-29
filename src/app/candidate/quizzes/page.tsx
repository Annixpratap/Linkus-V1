import { currentUser } from "@/lib/session";
import { quizFeedback } from "@/features/assessments/feedback";
import { catalog, catalogCount } from "@/features/catalog/service";
import { candidateDashboard } from "@/features/assessments/service";
import Link from "next/link";
import CatalogExplorer from "../catalog-explorer";
import CandidatePaginationLink from "../pagination-link";
import PrepareTabs from "../prepare-tabs";
import styles from "../journey.module.css";

const VISIBLE_ATTEMPTS = 5;

export default async function CandidateQuizzes({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; tracksPage?: string }>;
}) {
  const user = await currentUser();
  const params = await searchParams;
  const page = Math.max(1, Math.min(10000, Math.floor(Number(params.page) || 1)));
  const tracksPage = Math.max(1, Math.min(10000, Math.floor(Number(params.tracksPage) || 1)));
  const [domains, totalTracks] = await Promise.all([catalog(tracksPage), catalogCount()]);
  const versionIds = domains.flatMap((d) => d.assessments.flatMap((a) => a.versions.map((v) => v.id)));
  const { attempts, completedCount, inProgressCount, attemptStatuses } =
    await candidateDashboard(user.id, page, versionIds);
  const totalAttempts = completedCount + inProgressCount;
  const recentAttempts = attempts.slice(0, VISIBLE_ATTEMPTS);
  const olderAttempts = attempts.slice(VISIBLE_ATTEMPTS);

  const attemptItem = (a: (typeof attempts)[number]) => (
    <div className="divider" key={a.id}>
      <div className="row" style={{ marginBottom: 4 }}>
        <span className="small muted">{a.version.assessment.domain.name}</span>
        <span className={`badge ${a.result ? "badge-brand" : "badge-warning"}`} style={{ margin: 0 }}>
          {a.result ? quizFeedback(a.result.points, a.result.maxPoints, {}).label : "In progress"}
        </span>
      </div>
      <h4 style={{ fontSize: "0.95rem" }}>{a.version.assessment.title}</h4>
      {a.result && new Date(a.result.sharingExpiresAt).getTime() <= Date.now() && (
        <p className="small muted">Past result · companies can no longer view it.</p>
      )}
      {a.result ? (
        <Link
          className="small"
          style={{ fontWeight: 600 }}
          href={`/results/${a.result.id}`}
          aria-label={`View result · ${a.result.points}/${a.result.maxPoints} points · ${a.version.assessment.title} · edition ${a.version.number}`}
        >
          View result · {a.result.points}/{a.result.maxPoints} points →
        </Link>
      ) : (
        <Link
          className="small"
          style={{ fontWeight: 600 }}
          href={`/candidate/attempts/${a.id}`}
          aria-label={`Resume saved attempt · ${a.version.assessment.title} · edition ${a.version.number}`}
        >
          Resume saved attempt →
        </Link>
      )}
    </div>
  );

  return (
    <>
      <PrepareTabs />
      <h1 id="quizzes-heading">Skills quizzes</h1>
      <p className="lead">
        Short scored quizzes that support your profile. Your professional
        interview sets your leaderboard rank, not these.
      </p>
      <section id="quizzes" aria-labelledby="quizzes-heading">
        <div className="split candidate-catalog">
          <CatalogExplorer domains={domains} attemptStatuses={attemptStatuses} totalTracks={totalTracks} />
          <aside className="sticky">
            <section className="card">
              <div className="row" style={{ marginBottom: 8 }}>
                <h3 style={{ margin: 0 }}>Your results &amp; attempts</h3>
                <span className="badge tabular">{attempts.length}</span>
              </div>
              {!attempts.length && (
                <p className="muted small" style={{ marginBottom: 0 }}>
                  {totalAttempts === 0
                    ? "Your first attempt will appear here after you start a quiz."
                    : `There are no attempts on page ${page}. Use Previous attempts to return to your history.`}
                </p>
              )}
              {recentAttempts.map(attemptItem)}
              {olderAttempts.length > 0 && (
                <details className={styles.more}>
                  <summary>Show {olderAttempts.length} more</summary>
                  {olderAttempts.map(attemptItem)}
                </details>
              )}
              {(page > 1 || page * 20 < totalAttempts) && (
                <div className="row" style={{ marginTop: 12 }}>
                  {page > 1 && <CandidatePaginationLink target="page" page={page - 1}>Previous attempts</CandidatePaginationLink>}
                  {page * 20 < totalAttempts && <CandidatePaginationLink target="page" page={page + 1}>More attempts</CandidatePaginationLink>}
                </div>
              )}
            </section>
          </aside>
        </div>
        {(tracksPage > 1 || tracksPage * 50 < totalTracks) && (
          <div className="row" style={{ marginTop: 16 }}>
            {tracksPage > 1 && <CandidatePaginationLink target="tracksPage" page={tracksPage - 1}>Previous tracks</CandidatePaginationLink>}
            {tracksPage * 50 < totalTracks && <CandidatePaginationLink target="tracksPage" page={tracksPage + 1}>More tracks</CandidatePaginationLink>}
          </div>
        )}
      </section>
    </>
  );
}
