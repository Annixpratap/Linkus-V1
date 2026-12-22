import Link from "next/link";
import { currentUser } from "@/lib/session";
import { requireRole } from "@/features/identity/service";
import { adminPrivacyRequests, privacyIntakeAvailable } from "@/features/privacy/service";

export default async function AdminPrivacyPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await currentUser();
  await requireRole(user.id, "ADMIN");
  const page = Math.max(1, Math.min(10000, Math.floor(Number((await searchParams).page) || 1)));

  if (!privacyIntakeAvailable) {
    return (
      <>
        <p className="eyebrow">Platform administration</p>
        <h1>Privacy intake is not configured.</h1>
      </>
    );
  }

  const { items, total } = await adminPrivacyRequests(user.id, page);

  return (
    <>
      <p className="eyebrow">Platform administration</p>
      <h1>Open privacy requests.</h1>
      <p className="lead">
        Local intake only. These records require a named operator and a verified
        contact before any real-candidate use. An account closure request is not
        a completed closure or deletion.
      </p>
      {items.length === 0 ? (
        <p className="muted">No open requests on this page.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th scope="col">Received</th><th scope="col">Request</th><th scope="col">Account</th><th scope="col">Details</th></tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td><time dateTime={item.createdAt.toISOString()}>{item.createdAt.toLocaleDateString("en-IN")}</time></td>
                  <td>{item.kind.replaceAll("_", " ").toLowerCase()}</td>
                  <td>{item.user.name}<br /><span className="muted">{item.user.email}</span></td>
                  <td>{item.details || "No extra details supplied."}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="row-start">
        {page > 1 && <Link href={`/admin/privacy?page=${page - 1}`}>Previous</Link>}
        {page * 20 < total && <Link href={`/admin/privacy?page=${page + 1}`}>Next</Link>}
      </div>
      <p className="small muted">Showing page {page} of {Math.max(1, Math.ceil(total / 20))}.</p>
    </>
  );
}
