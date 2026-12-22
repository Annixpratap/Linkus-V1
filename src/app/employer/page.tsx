import { currentUser } from "@/lib/session";
import Leaderboard from "./leaderboard";
import { employerResults } from "@/features/results/service";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  contactDates,
  formatDay,
  formatScore,
  roleDomains,
} from "@/features/recruiting/service";
import { leaderboard } from "@/features/recruiting/discovery";
import { EvidenceControls } from "../evidence-controls";
import { employerInterviewEvaluations } from "@/features/interviews/review";
import styles from "./employer.module.css";

type Params = {
  page?: string;
  board?: string;
  domain?: string;
  kind?: string;
  saved?: string;
  version?: string;
};

const pageNumber = (value?: string) =>
  Math.max(1, Math.min(10000, Math.floor(Number(value) || 1)));

export default async function Employer({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const u = await currentUser();
  if (!u.roles.some((role) => role.role === "EMPLOYER")) notFound();
  const params = await searchParams;
  const domain =
    typeof params.domain === "string" && params.domain
      ? params.domain.slice(0, 128)
      : undefined;
  const kind =
    params.kind === "quiz" || params.kind === "interview"
      ? params.kind
      : undefined;
  const version =
    kind && typeof params.version === "string" && params.version
      ? params.version.slice(0, 128)
      : undefined;
  const saved = params.saved === "1";
  const filter = { domain, kind, version, saved };
  const page = pageNumber(params.page);
  const boardPage = pageNumber(params.board);
  // Every link keeps the other list's position and the active filters.
  const query = (change: Partial<Record<keyof Params, string | undefined>>) => {
    const state: Record<string, string | undefined> = {
      domain,
      kind,
      version,
      saved: saved ? "1" : undefined,
      page: page > 1 ? String(page) : undefined,
      board: boardPage > 1 ? String(boardPage) : undefined,
      ...change,
    };
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(state))
      if (value && !((key === "page" || key === "board") && value === "1"))
        search.set(key, value);
    return search.toString();
  };
  const href = (change: Parameters<typeof query>[0]) => {
    const text = query(change);
    return text ? "/employer?" + text : "/employer";
  };
  const returnTo = query({});
  const [{ results, totalCount }, interviews, domains, board] =
    await Promise.all([
      employerResults(u.id, page, filter),
      employerInterviewEvaluations(u.id, filter, page),
      roleDomains(u.id),
      leaderboard(u.id, domain, boardPage, saved),
    ]);
  const interviewEvaluations = interviews.slice(0, 20);
  const dates = await contactDates(u.id, {
    quiz: results.filter((r) => r.contactStatus !== "NONE").map((r) => r.grantId),
    interview: [...board.items, ...interviewEvaluations]
      .filter((s) => s.contactStatus !== "NONE")
      .map((s) => s.id),
  });
  const current = domains.find((d) => d.id === domain);
  const listedTotal = Object.values(board.domains).reduce((n, c) => n + c, 0);
  const reportCount = results.length + interviewEvaluations.length;

  return (
    <>
      <p className="eyebrow">Employer workspace</p>
      <h1>Find candidates by skill</h1>
      <p className="lead">
        Choose a domain to see who’s open to a conversation. Review projects,
        interview ratings and supporting quizzes before you reach out.
      </p>
      <nav className="domain-links" aria-label="Browse leaderboards">
        <Link href="/employer" aria-current={!domain ? "page" : undefined}>
          All domains
          {listedTotal > 0 && (
            <span className={styles.count}> · {listedTotal}</span>
          )}
        </Link>
        {domains.map((d) => {
          const listed = board.domains[d.id] ?? 0;
          return (
            <Link
              key={d.id}
              href={`/employer?domain=${encodeURIComponent(d.id)}`}
              aria-current={domain === d.id ? "page" : undefined}
              aria-label={`${d.name}, ${listed} listed ${listed === 1 ? "candidate" : "candidates"}`}
            >
              {d.name}
              {listed > 0 && <span className={styles.count}> · {listed}</span>}
            </Link>
          );
        })}
      </nav>
      <form action="/employer" className={`row ${styles.filters}`}>
        <label>
          Role domain
          <select name="domain" defaultValue={domain ?? ""}>
            <option value="">All domains</option>
            {domains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Evidence type
          <select name="kind" defaultValue={kind ?? ""}>
            <option value="">All evidence</option>
            <option value="quiz">Quiz</option>
            <option value="interview">Interview</option>
          </select>
        </label>
        <label className="row-start">
          <input
            name="saved"
            type="checkbox"
            value="1"
            defaultChecked={saved}
          />{" "}
          Shortlist only
        </label>
        <button>Apply filters</button>
        <Link href="/employer">Reset</Link>
      </form>
      <p className="small muted">
        Numbers after each domain count candidates listed with your company.
        Shortlists are shared with your organization. “Evidence type” filters
        only the directly shared reports further down.
      </p>
      <Leaderboard
        board={board}
        dates={dates}
        domain={current}
        domains={domains}
        saved={saved}
        page={boardPage}
        pageHref={(n) => href({ board: String(n) })}
        domainHref={(id) =>
          href({ domain: id, version: undefined, page: "1", board: "1" })
        }
        returnTo={returnTo}
      />

      <h2 className="divider">Reports shared directly</h2>
      <p className="small muted">
        {version
          ? "Showing one quiz version or scoring guide. Apply filters to see all. "
          : "Compare scores only between candidates who took the same quiz version or were scored with the same interview scoring guide. "}
        Contact requests ask for interest inside Linkus. No personal contact
        details are shared.
      </p>
      <p className="eyebrow divider">
        On this page · {reportCount} {reportCount === 1 ? "report" : "reports"}
      </p>

      {kind !== "quiz" && (
        <section
          className="divider"
          aria-labelledby="shared-interviews-heading"
        >
          <h2 id="shared-interviews-heading">Interview evaluations</h2>
          <p className="small muted">
            These candidates shared one interview result with your company
            without listing on the leaderboard. Interviewers’ private notes and
            conflict checks are never shown.
          </p>
          {!interviewEvaluations.length ? (
            <p className="small muted">
              {saved
                ? "No shortlisted interview results here."
                : "No interview results shared directly on this page."}
            </p>
          ) : (
            interviewEvaluations.map((share) => {
              const evaluation = share.evaluation;
              const contact = dates[share.id] ?? {};
              return (
                <article className="divider" key={share.id}>
                  <p className="eyebrow">
                    {evaluation.session.domain.name} ·{" "}
                    {evaluation.rubricVersion.rubric.title}, scoring guide{" "}
                    {evaluation.rubricVersion.number}
                  </p>
                  <h3>{share.displayName}</h3>
                  <p className="small muted">
                    Shared with {share.organization.name} · interviewed{" "}
                    {formatDay(evaluation.session.startsAt)}
                    {evaluation.revision > 1 &&
                      " · rating corrected after review"}
                  </p>
                  <p>
                    <strong>Interview score:</strong>{" "}
                    {formatScore(evaluation.score)} of 100
                  </p>
                  <ol className="plain-list">
                    {evaluation.ratings.map(({ rating, criterion }) => (
                      <li className="divider" key={criterion.title}>
                        <strong>{criterion.title}</strong> · {rating} of 4 ·{" "}
                        {criterion.weight}% of score
                        <p className="small muted">{criterion.description}</p>
                        <p className="small muted">
                          What {rating} means:{" "}
                          {
                            [
                              criterion.anchor0,
                              criterion.anchor1,
                              criterion.anchor2,
                              criterion.anchor3,
                              criterion.anchor4,
                            ][rating]
                          }
                        </p>
                      </li>
                    ))}
                  </ol>
                  <Link
                    href={href({
                      kind: "interview",
                      version: evaluation.rubricVersionId,
                      page: "1",
                    })}
                  >
                    Compare only with this scoring guide
                  </Link>
                  <EvidenceControls
                    kind="interview"
                    grant={share.id}
                    status={share.contactStatus}
                    saved={share.shortlistedAt}
                    requestedAt={contact.requestedAt}
                    repliedAt={contact.repliedAt}
                  />
                </article>
              );
            })
          )}
        </section>
      )}

      {kind === "interview" ? null : !results.length ? (
        <section className="divider">
          <h2>
            {totalCount === 0
              ? "No matching quiz reports"
              : `No quiz reports on page ${page}`}
          </h2>
          <p className="muted" style={{ marginBottom: 0 }}>
            {totalCount === 0
              ? saved
                ? "No shortlisted quiz reports match these filters."
                : "Quiz reports appear here when a candidate shares one with your organization."
              : "Return to an earlier page to review active shares."}
          </p>
        </section>
      ) : (
        <div>
          {results.map((r) => {
            const assessment = r.result.attempt.version.assessment;
            const versionNumber = r.result.attempt.version.number;
            const contact = dates[r.grantId] ?? {};
            return (
              <section
                className="divider grid-2"
                key={`${r.resultId}-${r.organization.name}`}
              >
                <div>
                  <p className="eyebrow">
                    Shared with {r.organization.name} · version {versionNumber}
                  </p>
                  <h2 style={{ marginBottom: 4 }}>{r.displayName}</h2>
                  <p className="small muted" style={{ marginBottom: 14 }}>
                    {assessment.domain.name} · {assessment.title} (
                    {assessment.level})
                  </p>

                  <div className="row" style={{ marginBottom: 8 }}>
                    <div className="stat">
                      {formatScore(r.result.percentage)}%
                    </div>
                    <div className="small muted tabular">
                      {r.result.points} / {r.result.maxPoints} pts
                    </div>
                  </div>
                  <div className="progress-track" style={{ marginBottom: 14 }}>
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.min(100, Math.max(0, r.result.percentage))}%`,
                      }}
                    />
                  </div>
                </div>
                <div>
                  <div className="row">
                    <span className="small muted">
                      Completed {formatDay(r.result.createdAt)}
                    </span>
                    <Link
                      className="button secondary"
                      href={`/results/${r.resultId}?grant=${encodeURIComponent(r.grantId)}&from=${encodeURIComponent(returnTo)}`}
                    >
                      Review assessment evidence
                    </Link>
                    <Link
                      href={href({
                        kind: "quiz",
                        version: r.result.attempt.version.id,
                        page: "1",
                      })}
                    >
                      Compare only with this quiz version
                    </Link>
                  </div>
                  <EvidenceControls
                    kind="quiz"
                    grant={r.grantId}
                    status={r.contactStatus}
                    saved={r.shortlistedAt}
                    requestedAt={contact.requestedAt}
                    repliedAt={contact.repliedAt}
                  />
                </div>
              </section>
            );
          })}
        </div>
      )}

      <div className="row" style={{ marginTop: 12 }}>
        {page > 1 && (
          <Link className="button secondary" href={href({ page: String(page - 1) })}>
            Previous page
          </Link>
        )}
        {(page * 20 < totalCount || interviews.length > 20) && (
          <Link className="button secondary" href={href({ page: String(page + 1) })}>
            Next page
          </Link>
        )}
      </div>
    </>
  );
}
