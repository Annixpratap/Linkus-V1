import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/session";
import { pilotMetrics } from "@/features/administration/metrics";
const percent = (n: number | null) =>
  n === null ? "No observations" : (100 * n).toFixed(1) + "%";
function duration(n: number | null) {
  if (n === null) return "No observations";
  if (n < 1) return "Under one second";
  if (n < 60) return Math.floor(n) + " s";
  if (n < 3600) return Math.floor(n / 60) + " min";
  if (n < 86400) return (n / 3600).toFixed(1) + " h";
  return (n / 86400).toFixed(1) + " days";
}

export default async function Metrics() {
  const user = await currentUser();
  if (!user.roles.some((role) => role.role === "ADMIN")) notFound();
  const data = await pilotMetrics(user.id);
  return (
    <article>
      <p>
        <Link href="/admin">Back to administration</Link>
      </p>
      <p className="eyebrow">Synthetic data · All time</p>
      <h1>Workflow measures</h1>
      <p className="lead">
        These figures describe local activity only. Older records may contain
        clock offsets.
      </p>
      <dl>
        <dt className="divider">Assessment completion</dt>
        <dd>
          {percent(data.attempts ? data.finalized / data.attempts : null)} ·{" "}
          {data.finalized} of {data.attempts} attempts finalized, including
          timeouts.
        </dd>
        <dt className="divider">Registration to first result</dt>
        <dd>
          {duration(data.firstSeconds)} · median per candidate with a
          nonnegative interval.
        </dd>
        <dt className="divider">Calibration agreement</dt>
        <dd>
          {percent(data.agreement)} · exact agreement across {data.pairs} paired
          criterion ratings on the same case.
        </dd>
        <dt className="divider">Review to shortlist</dt>
        <dd>
          {duration(data.reviewSeconds)} · median elapsed time across{" "}
          {data.timed} timed selections on current shares. Includes idle time
          and may span recruiters within one organization.
        </dd>
      </dl>
    </article>
  );
}
