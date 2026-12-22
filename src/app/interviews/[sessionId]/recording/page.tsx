import { notFound } from "next/navigation";
import Link from "next/link";
import { currentUser } from "@/lib/session";
import { AccessError } from "@/features/identity/service";
import { interviewRecordingPreferences } from "@/features/interviews/recording-consent";
import { ActionForm, ActionSubmit } from "@/app/action-form";
import { saveRecordingPreference } from "./actions";

export default async function RecordingPreferences({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const user = await currentUser();
  const { sessionId } = await params;
  let preferences;
  try {
    preferences = await interviewRecordingPreferences(user.id, sessionId);
  } catch (error) {
    if (error instanceof AccessError) notFound();
    throw error;
  }
  return (
    <article>
      <p className="eyebrow">{preferences.domain} interview</p>
      <h1>Recording preferences</h1>
      <p className="lead">
        Choose whether your interview may include audio, video and a written
        transcript.
      </p>
      <p className="notice">
        Synthetic interviews only. Once both people agree and connect, Linkus
        automatically records each camera and microphone and transcribes
        locally. No devices start on this page.
      </p>
      <section className="divider">
        <h2>What your choice means</h2>
        <p>
          Capture requires agreement from both participants. You can decline or
          withdraw your agreement. The interview can continue without recording.
        </p>
        <p>
          Recordings and transcripts are private to the candidate and assigned
          interviewer. Employers do not receive them. They support human review
          and do not automatically determine a rating.
        </p>
        <p>
          Files are kept on the local host for 24 hours. Declining disables
          recording for this interview. Withdrawal stops further capture after a
          short connection delay. Earlier footage remains until expiry.
        </p>
        <p>
          Your current choice:{" "}
          <strong>
            {preferences.decision === null
              ? "Not decided"
              : preferences.decision
                ? "Allowed for local demonstration"
                : "Declined"}
          </strong>
        </p>
        <ActionForm action={saveRecordingPreference}>
          <input type="hidden" name="sessionId" value={sessionId} />
          <input
            type="hidden"
            name="policyVersion"
            value={preferences.policyVersion}
          />
          <label htmlFor="recording-choice">Recording choice</label>
          <select
            key={String(preferences.decision)}
            id="recording-choice"
            name="decision"
            defaultValue={
              preferences.decision === null
                ? ""
                : preferences.decision
                  ? "accept"
                  : "decline"
            }
            required
          >
            <option value="" disabled>
              Select a choice
            </option>
            <option value="accept" disabled={preferences.decision === false}>
              Allow audio, video and transcript
            </option>
            <option value="decline">Decline or withdraw recording</option>
          </select>
          <ActionSubmit>Save recording preference</ActionSubmit>
        </ActionForm>
        <p className="small muted">
          Policy version: {preferences.policyVersion}
        </p>
      </section>
      <p>
        <a href={`/interviews/${sessionId}/room`}>Open interview room</a>
      </p>
      <Link href="/workspace">Return to workspace</Link>
    </article>
  );
}
