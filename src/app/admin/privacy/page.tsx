import Link from "next/link";
import { currentUser } from "@/lib/session";
import { requireRole } from "@/features/identity/service";
import { answerDataRequest, closeRequestedAccount } from "@/app/actions";
import { ActionForm, ActionSubmit } from "@/app/action-form";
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
        Answer each request here. The requester sees your answer on their
        privacy page. Closing an account cannot be undone.
      </p>
      {items.length === 0 ? (
        <p className="muted">No open requests on this page.</p>
      ) : (
        items.map((item) => {
          const closable = item.kind === "ACCOUNT_CLOSURE" || item.kind === "ERASURE";
          const title = item.kind.replaceAll("_", " ").toLowerCase();
          return (
            <section className="card" key={item.id} aria-label={`${title} · ${item.user.email}`}>
              <p className="eyebrow">
                Received <time dateTime={item.createdAt.toISOString()}>{item.createdAt.toLocaleDateString("en-IN")}</time>
              </p>
              <h2>{title.charAt(0).toUpperCase() + title.slice(1)}</h2>
              <p className="muted">{item.user.name} · {item.user.email}</p>
              <p>{item.details || "No extra details supplied."}</p>
              {item.user.id === user.id ? (
                <p className="notice">Another administrator must handle your own request.</p>
              ) : (
                <>
                  {closable && (
                    <details className="divider">
                      <summary>Close this account</summary>
                      <p className="small muted">
                        This removes sign-in, employer access, upcoming
                        interviews, the profile, the résumé and saved practice.
                        Finished quiz and interview records stay without a name
                        until their retention period ends. Delete the
                        person&apos;s sign-in in Clerk separately, and email them
                        when it is done.
                      </p>
                      <ActionForm action={closeRequestedAccount}>
                        <input type="hidden" name="id" value={item.id} />
                        <label>
                          Type the account email to confirm
                          <input name="confirmEmail" type="email" autoComplete="off" required />
                        </label>
                        <ActionSubmit pendingLabel="Closing account…">Close account permanently</ActionSubmit>
                      </ActionForm>
                    </details>
                  )}
                  <details className="divider">
                    <summary>{closable ? "Decline this request" : "Answer this request"}</summary>
                    <ActionForm action={answerDataRequest}>
                      <input type="hidden" name="id" value={item.id} />
                      {closable ? (
                        <input type="hidden" name="outcome" value="DECLINED" />
                      ) : (
                        <label>
                          Outcome
                          <select name="outcome" defaultValue="FULFILLED">
                            <option value="FULFILLED">Completed</option>
                            <option value="DECLINED">Declined</option>
                          </select>
                        </label>
                      )}
                      <label>
                        Answer shown to the requester
                        <textarea name="response" minLength={10} maxLength={1000} required />
                      </label>
                      <ActionSubmit className="secondary" pendingLabel="Saving answer…">Save answer</ActionSubmit>
                    </ActionForm>
                  </details>
                </>
              )}
            </section>
          );
        })
      )}
      <div className="row-start">
        {page > 1 && <Link href={`/admin/privacy?page=${page - 1}`}>Previous</Link>}
        {page * 20 < total && <Link href={`/admin/privacy?page=${page + 1}`}>Next</Link>}
      </div>
      <p className="small muted">Showing page {page} of {Math.max(1, Math.ceil(total / 20))}.</p>
    </>
  );
}
