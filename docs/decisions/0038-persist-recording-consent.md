# ADR 0038: Persist local recording consent and stop intents

Date: 2026-12-12 (Asia/Calcutta)
Status: local foundation implemented; capture remains disabled.

Store each consent decision as a new row containing participant ID, assigned interviewer ID, policy version and timestamp. This preserves decision history instead of overwriting a boolean. Foreign keys retain identity/session integrity. The service locks the session before decisions and withdrawal commands; participants are derived from the database, never client roles.

Withdrawal cancels pending starts and inserts one STOP job per generation in the same transaction. A unique session/generation/operation constraint prevents duplicate stop jobs during retries. Allow withdrawal after cancellation or approval revocation. Acceptance requires active identity, current participant assignment, approved active interviewer and a scheduled or active session. Production intake remains denied until the policy and services are configured.

Alternatives: an in-memory consent flag loses history and is unsafe across processes; a provider call inside the consent request cannot atomically commit database state. Durable intents allow later worker integration.

Consequences: this schema is a foundation, not a runnable queue. No start endpoint or worker exists. Before executing jobs, add leases/retries/provider binding and recheck current consent, both active identities, assignment and policy under the established lock order. STOP is idempotent; late start reconciliation needs provider confirmation and must not treat an earlier completed STOP as sufficient for a later provider admission. No raw media or transcript is stored yet.

Verification: additive migration applied to the isolated test database; 19 tests passed including outsider denial and concurrent withdrawal producing one stop intent. Existing published assessment migrations were not edited.
