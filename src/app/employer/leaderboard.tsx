import type { CSSProperties } from "react";
import { ReviewTimer } from "./review-timer";
import Link from "next/link";
import type { leaderboard } from "@/features/recruiting/discovery";
import {
  formatDay,
  formatScore,
  type ContactDates,
} from "@/features/recruiting/service";
import { EvidenceControls } from "../evidence-controls";
import { Avatar } from "../marks";
import styles from "./employer.module.css";

type Board = Awaited<ReturnType<typeof leaderboard>>;
type Domain = { id: string; name: string };

const contactLabel: Record<string, string> = {
  REQUESTED: "Awaiting reply",
  ACCEPTED: "Interested",
  DECLINED: "Not interested",
};

export default function Leaderboard({
  board,
  dates,
  domain,
  domains,
  saved,
  page,
  pageHref,
  domainHref,
  returnTo,
}: {
  board: Board;
  dates: ContactDates;
  domain?: Domain;
  domains: Domain[];
  saved: boolean;
  page: number;
  pageHref: (page: number) => string;
  domainHref: (id: string) => string;
  returnTo: string;
}) {
  const { items, hasMore } = board;
  const elsewhere = domains.filter(
    (d) => d.id !== domain?.id && board.domains[d.id],
  );
  return (
    <section aria-labelledby="leaderboard-title" className={styles.board}>
      <h2 id="leaderboard-title">
        {domain ? `${domain.name} leaderboard` : "Leaderboard"}
      </h2>
      <p className={styles.intro}>
        Only candidates who chose to list with your company appear here. Each
        is ranked by their latest interview with a professional interviewer.
        Ranks compare only candidates scored with the same scoring guide in the
        same domain, so each heading below starts a separate ranking. Equal
        scores share a rank.
      </p>
      <p className={styles.legend}>
        Interview score: weighted total out of 100. Criterion ratings run from
        0 (lowest) to 4 (highest), each judged against written descriptions in
        the scoring guide.
      </p>
      {!items.length && (
        <div className="divider">
          <p>
            {saved
              ? "No shortlisted candidates here yet. Clear “Shortlist only” to see everyone listed with your company."
              : `No candidates have listed with your company${domain ? " in " + domain.name : ""} yet. Candidates opt in one company at a time, so this list grows as they choose you.`}
          </p>
          {elsewhere.length > 0 && (
            <p className="small">
              Candidates are listed in{" "}
              {elsewhere.map((d, i) => (
                <span key={d.id}>
                  {i > 0 && ", "}
                  <Link href={domainHref(d.id)}>{d.name}</Link>
                </span>
              ))}
              .
            </p>
          )}
          <p className="small muted">
            Interview results candidates shared directly appear below.
          </p>
        </div>
      )}
      {items.map((item, i) => {
        const review = item.evaluation;
        const prior = items[i - 1];
        const contact = dates[item.id] ?? {};
        const status = contactLabel[item.contactStatus];
        const fresh =
          !prior ||
          prior.organization.name !== item.organization.name ||
          prior.evaluation.rubricVersionId !== review.rubricVersionId ||
          prior.evaluation.session.domainId !== review.session.domainId;
        return (
          <div key={item.id}>
            {fresh && (
              <h3 className={styles.group}>
                {review.session.domain.name} ·{" "}
                {review.rubricVersion.rubric.title}{" "}
                <span>
                  (scoring guide {review.rubricVersion.number}) · {item.of}{" "}
                  {item.of === 1 ? "candidate" : "candidates"} listed with{" "}
                  {item.organization.name}
                </span>
              </h3>
            )}
            <details className={styles.entry}>
              <summary>
                <span className={styles.rank}>
                  <strong>{item.rank}</strong>
                  <small>of {item.of}</small>
                </span>
                <span className={styles.person}>
                  <Avatar name={item.displayName} />
                  <span>
                  <span className={styles.name}>{item.displayName}</span>
                  <span className={styles.headline}>
                    {item.listingHeadline}
                  </span>
                  <span className={styles.ratings}>
                    {review.ratings.map((r) => (
                      <span key={r.criterion.id}>
                        {r.criterion.title} <b>{r.rating}</b>
                        <i aria-hidden="true" style={{ "--share": `${(r.rating / 4) * 100}%` } as CSSProperties} />
                      </span>
                    ))}
                  </span>
                  </span>
                </span>
                <span className={styles.status}>
                  {item.shortlistedAt && <span>Shortlisted</span>}
                  {status && (
                    <span>
                      {status}
                      {item.contactStatus === "REQUESTED" &&
                        contact.requestedAt && (
                          <small>Asked {formatDay(contact.requestedAt)}</small>
                        )}
                      {item.contactStatus !== "REQUESTED" &&
                        contact.repliedAt && (
                          <small>Replied {formatDay(contact.repliedAt)}</small>
                        )}
                    </span>
                  )}
                </span>
                <span className={styles.score}>
                  <strong>{formatScore(review.score)}</strong>
                  <small>of 100</small>
                </span>
              </summary>
              <ReviewTimer grant={item.id} kind="interview" />
              <div className={styles.detail}>
                <div>
                  <h4>Project contribution</h4>
                  <p>{item.listingProject}</p>
                  {item.listingQuote && (
                    <>
                      <h4>Candidate-selected transcript excerpt</h4>
                      <blockquote>“{item.listingQuote}”</blockquote>
                    </>
                  )}
                  {item.transcript.length > 0 && (
                    <details>
                      <summary>
                        Full interview transcript · approved by the candidate
                      </summary>
                      <ol className="transcript">
                        {item.transcript.map((line, n) => (
                          <li key={n}>
                            <strong>{line.speaker}</strong> {line.text}
                          </li>
                        ))}
                      </ol>
                    </details>
                  )}
                  {item.quizzes.length > 0 && (
                    <>
                      <h4>Shared quizzes</h4>
                      {item.quizzes.map((q) => (
                        <p key={q.grant}>
                          <Link
                            href={`/results/${q.resultId}?grant=${encodeURIComponent(q.grant)}&from=${encodeURIComponent(returnTo)}`}
                          >
                            {q.title}, version {q.version} ·{" "}
                            {formatScore(q.percentage)}%
                          </Link>
                        </p>
                      ))}
                    </>
                  )}
                </div>
                <div>
                  <h4>Interview ratings</h4>
                  <p className="small muted">
                    Interviewed {formatDay(review.session.startsAt)}
                    {review.revision > 1 && " · rating corrected after review"}
                  </p>
                  <ol className={styles.criteria}>
                    {review.ratings.map((r) => (
                      <li key={r.criterion.id}>
                        <span>
                          {r.criterion.title}{" "}
                          <span className="muted">
                            · {r.criterion.weight}% of score
                          </span>
                        </span>
                        <strong>{r.rating} of 4</strong>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
              <div className={styles.actions}>
                <EvidenceControls
                  grant={item.id}
                  kind="interview"
                  status={item.contactStatus}
                  saved={item.shortlistedAt}
                  requestedAt={contact.requestedAt}
                  repliedAt={contact.repliedAt}
                />
              </div>
            </details>
          </div>
        );
      })}
      {(page > 1 || hasMore) && (
        <nav className={styles.pager} aria-label="Leaderboard pages">
          {page > 1 && <Link href={pageHref(page - 1)}>Previous profiles</Link>}
          {hasMore && <Link href={pageHref(page + 1)}>More profiles</Link>}
        </nav>
      )}
    </section>
  );
}
