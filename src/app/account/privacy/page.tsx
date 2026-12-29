import Link from "next/link";
import { currentUser } from "@/lib/session";
import {
  myPrivacyRequests,
  privacyIntakeAvailable,
  privacyKind,
} from "@/features/privacy/service";
import { privacyContact } from "@/lib/app-config";
import { submitDataRequest } from "@/app/actions";
import { ActionForm, ActionSubmit } from "@/app/action-form";

const labels: Record<(typeof privacyKind.options)[number], string> = {
  ACCESS: "Question or access to my data",
  PERSONAL_DATA_CORRECTION: "Correct my personal information",
  ERASURE: "Erase personal information",
  GRIEVANCE: "Privacy concern",
  ACCOUNT_CLOSURE: "Close my account",
};

export default async function PrivacyPage() {
  const user = await currentUser();

  if (!privacyIntakeAvailable) {
    return (
      <>
        <p className="eyebrow">Account and privacy</p>
        <h1>Request intake is not configured.</h1>
        <p className="lead">
          This account cannot accept privacy requests until a verified contact
          and responsible operator are configured.
        </p>
        <Link href="/workspace">Return to your workspace</Link>
      </>
    );
  }

  const requests = await myPrivacyRequests(user.id);
  const contact = privacyContact();

  return (
    <>
      <p className="eyebrow">Account and privacy</p>
      <h1>Ask about your personal data.</h1>
      <p className="lead">
        Send a request for an administrator to review. It does not immediately
        change or delete your account. Do not enter passwords, answers, or
        private documents in the description.
      </p>
      {contact && (
        <p>
          You can also write to <a href={`mailto:${contact}`}>{contact}</a>, including after your account is closed.
        </p>
      )}

      <section className="profile-section" aria-labelledby="request-heading">
        <div>
          <p className="eyebrow">01 · New request</p>
          <h2 id="request-heading">What do you need reviewed?</h2>
          <p className="muted">
            Personal-data correction is separate from assessment scoring.
            Assessment scores and extra time cannot be requested here.
          </p>
        </div>
        <ActionForm action={submitDataRequest}>
          <label htmlFor="privacy-kind">Request type</label>
          <select id="privacy-kind" name="kind" required defaultValue="">
            <option value="" disabled>Choose a request type</option>
            {privacyKind.options.map((kind) => (
              <option value={kind} key={kind}>{labels[kind]}</option>
            ))}
          </select>
          <label htmlFor="privacy-details">Details (optional)</label>
          <textarea
            id="privacy-details"
            name="details"
            maxLength={1000}
            rows={4}
            placeholder="Describe the personal information or question, without attaching sensitive material."
          />
          <ActionSubmit pendingLabel="Recording request…">Record request</ActionSubmit>
        </ActionForm>
      </section>

      <section className="profile-section" aria-labelledby="history-heading">
        <div>
          <p className="eyebrow">02 · Your requests</p>
          <h2 id="history-heading">Current request history</h2>
        </div>
        <div>
          {requests.length === 0 ? (
            <p className="muted">You have no recorded requests.</p>
          ) : (
            <ul>
              {requests.map((request) => (
                <li key={request.id}>
                  <strong>{labels[request.kind as keyof typeof labels]}</strong>
                  {" · "}
                  {request.status.toLowerCase()}
                  {" · "}
                  <time dateTime={request.createdAt.toISOString()}>
                    {request.createdAt.toLocaleDateString("en-IN")}
                  </time>
                  {request.details && <p className="muted">{request.details}</p>}
                  {request.response && <p><strong>Answer:</strong> {request.response}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
