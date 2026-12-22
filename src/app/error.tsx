"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="card" style={{ maxWidth: 620, margin: "24px auto" }}>
      <span className="badge badge-danger">Request blocked</span>
      <h1>We couldn’t complete that request.</h1>
      <p className="muted">
        Check your permissions and form values, then try again. Published
        versions cannot be edited, and each interviewer can apply once per
        domain.
      </p>
      <div className="row-start">
        <button onClick={reset}>Try again</button>
        <Link className="button secondary" href="/">
          Return home
        </Link>
      </div>
    </section>
  );
}
