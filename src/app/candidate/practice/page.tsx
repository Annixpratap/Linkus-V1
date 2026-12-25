import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/session";
import { practiceHistory, practiceTopics, RETENTION_DAYS } from "@/features/practice/service";
import { removePractice } from "./actions";
import Conversation from "./conversation";
import styles from "./practice.module.css";

export default async function Practice({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const user = await currentUser();
  if (!user.roles.some((role) => role.role === "CANDIDATE")) notFound();
  const [topics, history] = await Promise.all([practiceTopics(user.id), practiceHistory(user.id)]);
  const tracks = Map.groupBy(topics, (item) => item.domain.name);
  const selected = (await searchParams).topic;
  const topic =
    topics.find((t) => t.id === selected) ??
    topics.find((t) => t.id === "evaluation") ??
    topics[0];
  return (
    <article>
      <p className="eyebrow">Private practice</p>
      <h1>Talk through a decision.</h1>
      <p className="lead">
        Try a three-question mock interview. Feedback is automated: it can
        miss context and does not check whether your answers are correct.
      </p>
      <p>
        Linkus saves each answer and its feedback to your private practice
        history for {RETENTION_DAYS} days. Only you can see it. Practice never
        changes your interview rating or leaderboard rank.
      </p>
      {topic ? (
        <div className="split">
          <div className="card">
            <details key={"picker-" + topic.id} className={styles.picker}>
              <summary>
                Change scenario · {topic.domain.name} / {topic.title}
              </summary>
              <p className="small muted">
                Switching scenarios clears your current answers.
              </p>
              <ul className={styles.tracks}>
                {Array.from(tracks, ([name, items]) => (
                  <li key={name}>
                    <strong>{name}</strong>
                    {items.map((item) =>
                      item.id === topic.id ? (
                        <strong aria-current="page" key={item.id}>
                          {item.title}
                        </strong>
                      ) : (
                        <Link
                          key={item.id}
                          href={
                            "/candidate/practice?topic=" +
                            encodeURIComponent(item.id)
                          }
                        >
                          {item.title}
                        </Link>
                      ),
                    )}
                  </li>
                ))}
              </ul>
            </details>
            <Conversation
              key={topic.id}
              topic={topic.id}
              question={topic.question}
            />
          </div>
          <aside className="card">
            <h2>Project interview</h2>
            <p>
              Practice four questions about a project you built and review your
              answers against the sample scoring guide.
            </p>
            <p>
              <Link href="/candidate/practice/project">Rehearse a project</Link>
            </p>
            <h2>{topic.title}</h2>
            <p>{topic.description}</p>
            <Link
              href={
                "/candidate?domain=" +
                encodeURIComponent(topic.domain.id) +
                "&q=" +
                encodeURIComponent(topic.title)
              }
            >
              Review the syllabus
            </Link>
          </aside>
        </div>
      ) : (
        <p>No practice topics available.</p>
      )}
      <section className="divider" aria-labelledby="practice-history">
        <h2 id="practice-history">Your practice history</h2>
        {history.length === 0 ? (
          <p className="muted">Finish a three-question mock interview to see it here.</p>
        ) : (
          history.map((item) => (
            <details key={item.id} className="divider">
              <summary>
                {item.startedAt.toLocaleDateString("en-GB", { timeZone: "UTC" })} ·{" "}
                {item.coveredPoints} of {item.totalPoints} key points · {item.question}
              </summary>
              <ol className="transcript">
                {item.turns.map((turn, i) => (
                  <li key={i}>
                    <strong>Question</strong> {turn.question}
                    <strong>Your answer</strong> {turn.answer}
                    <strong>Feedback</strong> {turn.observation}
                  </li>
                ))}
              </ol>
              <form action={removePractice}>
                <input type="hidden" name="session" value={item.id} />
                <p className="small muted">
                  Deleted automatically on {item.expiresAt.toLocaleDateString("en-GB", { timeZone: "UTC" })}.
                </p>
                <button className="secondary">Delete this session</button>
              </form>
            </details>
          ))
        )}
      </section>
      <section className="divider" aria-labelledby="practice-next">
        <h2 id="practice-next">Ready for a scored interview?</h2>
        <p>
          Practice stays private. When you can explain your decisions
          comfortably, book a 60-minute interview with a professional. That
          score is what companies see.
        </p>
        <Link className="button" href="/candidate#book">
          Find an interview time
        </Link>
      </section>
    </article>
  );
}
