# ADR 0004: Dashboard summaries and seed preservation

Date: 2026-11-25 (Asia/Calcutta)
Status: Accepted

Remove candidate best-score and employer average-score metrics because they combine incompatible domains, levels and assessment versions. Keep individual scores attached to their assessment context. Grouped comparisons could be introduced later with explicit compatibility rules.

The assessment service returns a paginated attempt list, account-wide completion/in-progress counts, and statuses for the versions displayed in the catalog. Read these in one repeatable-read transaction after existing expiry finalization. This preserves a consistent summary without loading all historical attempts into the client. Deriving summaries from the current page was rejected because pagination changed apparent totals and hid completed catalog entries.

Domain seed upserts create missing records but preserve existing descriptions, consistent with other catalog seed upserts. Explicit administrator edits remain authoritative; reseeding must not silently overwrite them. No schema or migration changes are needed.
