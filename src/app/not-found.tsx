import Link from "next/link";
export default function NotFound() {
  return (
    <section className="card">
      <h1>Result unavailable</h1>
      <p>This link does not exist or you do not currently have access.</p>
      <Link href="/">Return to Linkus</Link>
    </section>
  );
}
