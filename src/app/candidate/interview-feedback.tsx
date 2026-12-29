import { ActionForm, ActionSubmit } from "@/app/action-form";
import { setInterviewEvaluationShare } from "@/app/actions";
import type { candidateInterviewSharing } from "@/features/interviews/review";
import Link from "next/link";
import styles from "./journey.module.css";

export type PublishedInterviewFeedback = {
  id: string;
  revision: number;
  score: unknown;
  publishedAt: Date | null;
  session: { startsAt: Date; domain: { name: string } };
  rubricVersion: { number: number; rubric: { title: string } };
  ratings: {
    rating: number;
    observation: string | null;
    criterion: {
      title: string;
      description: string;
      weight: number;
      anchor0: string;
      anchor1: string;
      anchor2: string;
      anchor3: string;
      anchor4: string;
    };
  }[];
};

type Sharing = Awaited<ReturnType<typeof candidateInterviewSharing>>;

const shortDate = (value: Date) =>
  new Date(value).toLocaleDateString("en-GB", { timeZone: "UTC" });

function FeedbackDetail({
  item,
  sharing,
}: {
  item: PublishedInterviewFeedback;
  sharing: Sharing;
}) {
  return (
    <>
      <p className="eyebrow">
        {item.session.domain.name} · {item.rubricVersion.rubric.title}
        {item.revision > 1 ? " · Updated score" : ""}
      </p>
      <p>
        <strong>Score:</strong> {Number(item.score).toFixed(2)} / 100
      </p>
      <p>
        <Link href={`/candidate/visibility?review=${item.id}`}>
          Get discovered with this interview →
        </Link>
      </p>
      <ol className="plain-list">
        {item.ratings.map(({ rating, observation, criterion }) => (
          <li className="divider" key={criterion.title}>
            <strong>{criterion.title}</strong> · {rating}/4 ·{" "}
            {(rating * criterion.weight) / 4} of {criterion.weight} points
            <p className="small muted">{criterion.description}</p>
            <p className="small muted">
              What a {rating}/4 means:{" "}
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
            {observation && <p className="small">{observation}</p>}
          </li>
        ))}
      </ol>
      <details className="divider">
        <summary>Send this report privately to one company</summary>
        <p className="small muted">
          This sends the report to the company you choose. It does not list you
          on their leaderboard; to be found by companies, use Get discovered.
          Companies see your ratings and score, not your interviewer’s written
          notes. If your score is updated later, share the updated report
          again.
        </p>
        {!sharing.organizations.length ? (
          <p className="small muted">
            No companies are available to share with yet.
          </p>
        ) : (
          <ActionForm action={setInterviewEvaluationShare}>
            <input name="evaluationId" type="hidden" value={item.id} />
            <input name="grant" type="hidden" value="true" />
            <label>
              Company
              <select name="organizationId" required defaultValue="">
                <option disabled value="">
                  Choose a company
                </option>
                {sharing.organizations.map((organization) => (
                  <option key={organization.id} value={organization.id}>
                    {organization.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Report title the company sees
              <input
                name="displayName"
                required
                minLength={2}
                maxLength={100}
                defaultValue={`${item.session.domain.name} interview · ${shortDate(item.session.startsAt)}`}
              />
            </label>
            <ActionSubmit pendingLabel="Sharing…">Share report</ActionSubmit>
          </ActionForm>
        )}
      </details>
    </>
  );
}

export default function InterviewFeedback({
  items,
  sharing,
}: {
  items: PublishedInterviewFeedback[];
  sharing: Sharing;
}) {
  const [latest, ...earlier] = items;
  return (
    <section
      id="interview-feedback"
      className={`card ${styles.section}`}
      aria-labelledby="interview-feedback-heading"
    >
      <p className="eyebrow">Scored interviews</p>
      <h2 id="interview-feedback-heading">Interview feedback</h2>
      {!latest ? (
        <p className="small muted">
          Your scored feedback appears here after your professional interview
          has been scored and checked.
        </p>
      ) : (
        <>
          <article className="divider">
            <h3>{new Date(latest.session.startsAt).toLocaleDateString("en")}</h3>
            <FeedbackDetail item={latest} sharing={sharing} />
          </article>
          {earlier.length > 0 && <details className="divider">
          <summary>Earlier feedback ({earlier.length})</summary>
          {earlier.map((item) => (
            <details className="divider" key={item.id}>
              <summary>
                {new Date(item.session.startsAt).toLocaleDateString("en")} ·{" "}
                {item.session.domain.name} · {Number(item.score).toFixed(2)} / 100
              </summary>
              <FeedbackDetail item={item} sharing={sharing} />
            </details>
          ))}
          </details>}
        </>
      )}
      {(sharing.grants.length > 0 || sharing.page > 1) && (
        <details
          id="interview-permissions"
          className="divider"
          open={sharing.page > 1 || sharing.grants.length <= 3}
        >
          <summary>
            Companies you sent interview reports to
            {sharing.page === 1 && !sharing.hasMore
              ? ` · ${sharing.grants.length}`
              : ""}
          </summary>
          <p className="small muted">
            You can stop sharing at any time, even if a report is no longer
            available. To share with the same company again later, send the
            report again.
          </p>
          {sharing.grants.map((grant) => (
            <ActionForm
              action={setInterviewEvaluationShare}
              key={grant.id}
              className="divider"
            >
              <input name="grantId" type="hidden" value={grant.id} />
              <input name="grant" type="hidden" value="false" />
              <div className="row">
                <div style={{ overflowWrap: "anywhere", minWidth: 0 }}>
                  <strong>{grant.organization.name}</strong>
                  <p className="small">
                    {grant.displayName}
                    {grant.evaluation.revision > 1 ? " · Updated score" : ""} ·
                    Shared {shortDate(grant.createdAt)}
                  </p>
                </div>
                <ActionSubmit
                  className="secondary"
                  ariaLabel={`Stop sharing with ${grant.organization.name} · ${grant.displayName}`}
                  pendingLabel="Stopping…"
                >
                  Stop sharing
                </ActionSubmit>
              </div>
            </ActionForm>
          ))}
          <div className="row">
            {sharing.page > 1 && (
              <Link
                href={`/candidate/interviews?permissionsPage=${sharing.page - 1}#interview-permissions`}
              >
                Newer shares
              </Link>
            )}
            {sharing.hasMore && (
              <Link
                href={`/candidate/interviews?permissionsPage=${sharing.page + 1}#interview-permissions`}
              >
                Older shares
              </Link>
            )}
          </div>
        </details>
      )}
    </section>
  );
}
