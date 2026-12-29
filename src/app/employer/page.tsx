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
  view?: string;
  page?: string;
  board?: string;
  domain?: string;
  kind?: string;
  saved?: string;
  version?: string;
};
type State = Partial<Record<keyof Params, string | undefined>>;
type Interview = Awaited<
  ReturnType<typeof employerInterviewEvaluations>
>[number];
type Quiz = Awaited<ReturnType<typeof employerResults>>["results"][number];

const pageNumber = (value?: string) =>
  Math.max(1, Math.min(10000, Math.floor(Number(value) || 1)));

// Builds an employer URL from explicit state; first pages are implied.
function toHref(state: State) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(state))
    if (value && !((key === "page" || key === "board") && value === "1"))
      search.set(key, value);
  const text = search.toString();
  return text ? "/employer?" + text : "/employer";
}

export default async function Employer({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const u = await currentUser();
  if (!u.roles.some((role) => role.role === "EMPLOYER")) notFound();
  const params = await searchParams;
  const shared = params.view === "shared";
  const saved = params.saved === "1";
  const domain =
    !shared && typeof params.domain === "string" && params.domain
      ? params.domain.slice(0, 128)
      : undefined;
  const kind =
    shared && (params.kind === "quiz" || params.kind === "interview")
      ? params.kind
      : undefined;
  const version =
    kind && typeof params.version === "string" && params.version
      ? params.version.slice(0, 128)
      : undefined;
  const page = pageNumber(params.page);
  const boardPage = pageNumber(params.board);
  // Each view keeps only the parameters it uses, so links stay short.
  const state: State = shared
    ? {
        view: "shared",
        kind,
        version,
        saved: saved ? "1" : undefined,
        page: String(page),
      }
    : { domain, saved: saved ? "1" : undefined, board: String(boardPage) };
  const href = (change: State) => toHref({ ...state, ...change });
  const returnTo = href({}).replace(/^\/employer\??/, "");

  return (
    <>
      <h1>Find candidates</h1>
      <p className="lead">
        Browse candidates who listed with your company, or review results
        shared with you.
      </p>
      <nav className="tabs" aria-label="Employer views">
        <Link
          href={toHref({ domain })}
          aria-current={!shared && !saved ? "page" : undefined}
        >
          Leaderboard
        </Link>
        <Link
          href={toHref({ domain, saved: "1" })}
          aria-current={!shared && saved ? "page" : undefined}
        >
          Shortlist
        </Link>
        <Link
          href={toHref({ view: "shared" })}
          aria-current={shared ? "page" : undefined}
        >
          Shared with you
        </Link>
      </nav>
      {shared ? (
        <SharedView
          userId={u.id}
          filter={{ kind, version, saved }}
          page={page}
          href={href}
          returnTo={returnTo}
        />
      ) : (
        <BoardView
          userId={u.id}
          domain={domain}
          saved={saved}
          page={boardPage}
          href={href}
          returnTo={returnTo}
        />
      )}
    </>
  );
}

async function BoardView({
  userId,
  domain,
  saved,
  page,
  href,
  returnTo,
}: {
  userId: string;
  domain?: string;
  saved: boolean;
  page: number;
  href: (change: State) => string;
  returnTo: string;
}) {
  const [domains, board] = await Promise.all([
    roleDomains(userId),
    leaderboard(userId, domain, page, saved),
  ]);
  const dates = await contactDates(userId, {
    quiz: [],
    interview: board.items
      .filter((s) => s.contactStatus !== "NONE")
      .map((s) => s.id),
  });
  const current = domains.find((d) => d.id === domain);
  const listedTotal = Object.values(board.domains).reduce((n, c) => n + c, 0);
  const domainHref = (id?: string) => href({ domain: id, board: "1" });
  return (
    <>
      <nav className="domain-links" aria-label="Browse leaderboards">
        <Link href={domainHref()} aria-current={!domain ? "page" : undefined}>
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
              href={domainHref(d.id)}
              aria-current={domain === d.id ? "page" : undefined}
              aria-label={`${d.name}, ${listed} listed ${listed === 1 ? "candidate" : "candidates"}`}
            >
              {d.name}
              {listed > 0 && <span className={styles.count}> · {listed}</span>}
            </Link>
          );
        })}
      </nav>
      <Leaderboard
        board={board}
        dates={dates}
        domain={current}
        domains={domains}
        saved={saved}
        page={page}
        pageHref={(n) => href({ board: String(n) })}
        domainHref={domainHref}
        returnTo={returnTo}
      />
    </>
  );
}

async function SharedView({
  userId,
  filter,
  page,
  href,
  returnTo,
}: {
  userId: string;
  filter: { kind?: "quiz" | "interview"; version?: string; saved: boolean };
  page: number;
  href: (change: State) => string;
  returnTo: string;
}) {
  const [{ results, totalCount }, interviews] = await Promise.all([
    employerResults(userId, page, filter),
    employerInterviewEvaluations(userId, filter, page),
  ]);
  const interviewEvaluations = interviews.slice(0, 20);
  const dates = await contactDates(userId, {
    quiz: results
      .filter((r) => r.contactStatus !== "NONE")
      .map((r) => r.grantId),
    interview: interviewEvaluations
      .filter((s) => s.contactStatus !== "NONE")
      .map((s) => s.id),
  });
  // One list, newest share first.
  const items = [
    ...interviewEvaluations.map((share) => ({
      type: "interview" as const,
      at: share.createdAt,
      share,
    })),
    ...results.map((share) => ({
      type: "quiz" as const,
      at: share.grantedAt,
      share,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
  const kinds = [
    { label: "All", kind: undefined },
    { label: "Interviews", kind: "interview" },
    { label: "Quizzes", kind: "quiz" },
  ] as const;
  const hasMore = page * 20 < totalCount || interviews.length > 20;

  return (
    <section aria-label="Shared with you">
      <nav className="domain-links" aria-label="Filter shared results">
        {kinds.map((k) => (
          <Link
            key={k.label}
            href={href({ kind: k.kind, version: undefined, page: "1" })}
            aria-current={
              filter.kind === k.kind && !filter.version ? "page" : undefined
            }
          >
            {k.label}
          </Link>
        ))}
        <Link
          href={href({ saved: filter.saved ? undefined : "1", page: "1" })}
          aria-current={filter.saved ? "page" : undefined}
        >
          Shortlisted only
        </Link>
      </nav>
      {filter.version && (
        <p className="small muted">
          Showing one{" "}
          {filter.kind === "quiz" ? "quiz version" : "scoring guide"} only.{" "}
          <Link href={href({ kind: undefined, version: undefined, page: "1" })}>
            Show all
          </Link>
        </p>
      )}
      {!items.length ? (
        <p className="muted">
          {page > 1
            ? "Nothing more on this page. Return to an earlier page."
            : filter.saved
              ? "No shortlisted results match these filters."
              : "Results appear here when a candidate shares one with your company."}
        </p>
      ) : (
        items.map((item) =>
          item.type === "interview" ? (
            <InterviewRow
              key={item.share.id}
              share={item.share}
              contact={dates[item.share.id] ?? {}}
              compareHref={href({
                kind: "interview",
                version: item.share.evaluation.rubricVersionId,
                page: "1",
              })}
            />
          ) : (
            <QuizRow
              key={`${item.share.resultId}-${item.share.organization.name}`}
              share={item.share}
              contact={dates[item.share.grantId] ?? {}}
              returnTo={returnTo}
              compareHref={href({
                kind: "quiz",
                version: item.share.result.attempt.version.id,
                page: "1",
              })}
            />
          ),
        )
      )}
      {(page > 1 || hasMore) && (
        <nav className={styles.pager} aria-label="Shared result pages">
          {page > 1 && (
            <Link href={href({ page: String(page - 1) })}>Previous page</Link>
          )}
          {hasMore && (
            <Link href={href({ page: String(page + 1) })}>Next page</Link>
          )}
        </nav>
      )}
    </section>
  );
}

type Contact = { requestedAt?: Date; repliedAt?: Date };

function InterviewRow({
  share,
  contact,
  compareHref,
}: {
  share: Interview;
  contact: Contact;
  compareHref: string;
}) {
  const evaluation = share.evaluation;
  const titleId = `interview-${share.id}`;
  return (
    <section className={styles.item} aria-labelledby={titleId}>
      <div className={styles.itemHead}>
        <div>
          <h3 id={titleId}>{share.displayName}</h3>
          <p className="small muted">
            Interview · {evaluation.session.domain.name} ·{" "}
            {evaluation.rubricVersion.rubric.title}, scoring guide{" "}
            {evaluation.rubricVersion.number}
            {evaluation.revision > 1 && " · rating corrected after review"}
          </p>
        </div>
        <span className={styles.score}>
          <strong>{formatScore(evaluation.score)}</strong>
          <small>of 100</small>
        </span>
        <span className={`small muted ${styles.when}`}>
          Interviewed {formatDay(evaluation.session.startsAt)}
          <br />
          Shared with {share.organization.name}
        </span>
      </div>
      <details className={styles.breakdown}>
        <summary>Criterion ratings</summary>
        <ol className="plain-list">
          {evaluation.ratings.map(({ rating, criterion }) => (
            <li key={criterion.title}>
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
      </details>
      <div className={styles.itemActions}>
        <Link href={compareHref}>Compare only with this scoring guide</Link>
      </div>
      <EvidenceControls
        kind="interview"
        grant={share.id}
        status={share.contactStatus}
        saved={share.shortlistedAt}
        requestedAt={contact.requestedAt}
        repliedAt={contact.repliedAt}
      />
    </section>
  );
}

function QuizRow({
  share,
  contact,
  returnTo,
  compareHref,
}: {
  share: Quiz;
  contact: Contact;
  returnTo: string;
  compareHref: string;
}) {
  const version = share.result.attempt.version;
  const assessment = version.assessment;
  const titleId = `quiz-${share.grantId}`;
  return (
    <section className={styles.item} aria-labelledby={titleId}>
      <div className={styles.itemHead}>
        <div>
          <h3 id={titleId}>{share.displayName}</h3>
          <p className="small muted">
            Quiz · {assessment.domain.name} · {assessment.title} (
            {assessment.level}), version {version.number}
          </p>
        </div>
        <span className={styles.score}>
          <strong>{formatScore(share.result.percentage)}%</strong>
          <small>
            {share.result.points} / {share.result.maxPoints} pts
          </small>
        </span>
        <span className={`small muted ${styles.when}`}>
          Completed {formatDay(share.result.createdAt)}
          <br />
          Shared with {share.organization.name}
        </span>
      </div>
      <div className={styles.itemActions}>
        <Link
          className="button secondary"
          href={`/results/${share.resultId}?grant=${encodeURIComponent(share.grantId)}&from=${encodeURIComponent(returnTo)}`}
        >
          Review assessment evidence
        </Link>
        <Link href={compareHref}>Compare only with this quiz version</Link>
      </div>
      <EvidenceControls
        kind="quiz"
        grant={share.grantId}
        status={share.contactStatus}
        saved={share.shortlistedAt}
        requestedAt={contact.requestedAt}
        repliedAt={contact.repliedAt}
      />
    </section>
  );
}
