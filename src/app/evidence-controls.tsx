import { ActionForm, ActionSubmit } from "./action-form";
import { changeEvidence } from "./actions";
import { formatDay } from "@/features/recruiting/service";

export function EvidenceControls({
  grant,
  kind,
  status,
  saved,
  requestedAt,
  repliedAt,
  candidate = false,
}: {
  grant: string;
  kind: string;
  status: string;
  saved?: Date | null;
  requestedAt?: Date;
  repliedAt?: Date;
  candidate?: boolean;
}) {
  return (
    <ActionForm action={changeEvidence} className="divider">
      <input type="hidden" name="grant" value={grant} />
      <input type="hidden" name="kind" value={kind} />
      {candidate ? (
        <div className="row">
          {status === "REQUESTED" ? (
            <>
              <ActionSubmit name="operation" value="accept">
                Interested
              </ActionSubmit>
              <ActionSubmit
                className="secondary"
                name="operation"
                value="decline"
              >
                Decline
              </ActionSubmit>
            </>
          ) : (
            <ActionSubmit
              className="secondary"
              name="operation"
              value="withdraw"
            >
              Withdraw interest
            </ActionSubmit>
          )}
        </div>
      ) : (
        <>
          <div className="row">
            <ActionSubmit name="operation" value={saved ? "remove" : "save"}>
              {saved ? "Remove from shortlist" : "Add to shortlist"}
            </ActionSubmit>
            {status === "NONE" && (
              <ActionSubmit
                className="secondary"
                name="operation"
                value="request"
              >
                Request contact
              </ActionSubmit>
            )}
          </div>
          {status === "NONE" && (
            <p className="small muted">
              Asks the candidate in Linkus whether they would like to talk. No
              contact details are shared.
            </p>
          )}
          {status === "REQUESTED" && (
            <p className="small">
              Contact · Awaiting reply
              {requestedAt && ` · requested ${formatDay(requestedAt)}`}
            </p>
          )}
          {status === "ACCEPTED" && (
            <>
              <p className="small">
                Contact · Interested
                {repliedAt && ` since ${formatDay(repliedAt)}`}
                {requestedAt && ` · requested ${formatDay(requestedAt)}`}
              </p>
              <p className="small muted">
                Next: agree who will lead the conversation and what to discuss.
                Linkus does not send messages or share contact details.
              </p>
            </>
          )}
          {status === "DECLINED" && (
            <p className="small">
              Contact · Not interested
              {repliedAt && ` · ${formatDay(repliedAt)}`}
            </p>
          )}
        </>
      )}
    </ActionForm>
  );
}
