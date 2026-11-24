import Link from "next/link";
export default function Home() {
  return (
    <>
      <section className="hero">
        <p className="eyebrow">A clearer starting point</p>
        <h1>
          Build your skills.
          <br />
          Show the evidence.
        </h1>
        <p>
          Explore a focused learning path, take a structured assessment, and
          decide which employers can see your results.
        </p>
        <Link className="button secondary" href="/candidate">
          Explore assessments
        </Link>
      </section>
      <div className="grid">
        {[
          [
            "Study with direction",
            "Start with a clear syllabus in AI and machine learning. Know what will be assessed before you begin.",
          ],
          [
            "Understand your result",
            "See your score, topic breakdown, assessment version and the limits of what it measures.",
          ],
          [
            "Share on your terms",
            "Give a specific employer access to one result. Revoke that access whenever you choose.",
          ],
        ].map(([title, body]) => (
          <section className="card" key={title}>
            <h2>{title}</h2>
            <p className="muted">{body}</p>
          </section>
        ))}
      </div>
      <div className="notice">
        A quiz result describes performance on a specific assessment. It does
        not certify job readiness or replace an interview.
      </div>
    </>
  );
}
