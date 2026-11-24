"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="card">
      <h1>We couldn’t complete that request.</h1>
      <p>
        Check your permissions and form values, then try again. Published
        versions cannot be edited, and each interviewer can apply once per
        domain.
      </p>
      <button onClick={reset}>Try again</button>
    </section>
  );
}
