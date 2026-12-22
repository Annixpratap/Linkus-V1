import Link from "next/link";

export default function NotFound() {
  return (
    <section className="card" style={{ maxWidth: 620, margin: "24px auto" }}>
      <span className="badge badge-warning">404 · Access or missing record</span>
      <h1>Result unavailable</h1>
      <p className="muted">
        This link does not exist or you do not currently have access. If a
        candidate revoked sharing or your organization membership changed, access
        stops immediately.
      </p>
      <Link className="button secondary" href="/">
        Return to Linkus
      </Link>
    </section>
  );
}
