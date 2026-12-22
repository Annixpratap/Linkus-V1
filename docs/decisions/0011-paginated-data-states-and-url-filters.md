# ADR 0011: Keep filters in the URL and make list boundaries explicit

Date: 2026-11-25 (Asia/Calcutta)
Status: accepted for Phase 1 implementation.

## Context

Candidate track filters lived only in client state, so attempt navigation discarded them. Several lists stopped at fixed caps without a route to later records. Employer and administrator lists offered a next link whenever a page contained exactly 20 rows, including when no following row existed. Later empty pages reused copy meant for accounts with no data.

## Decision

Store candidate track and search filters in URL query parameters using the Next.js supported native history integration. Candidate pagination links read the live query parameters and preserve those filters. Track selection is scoped to the current 50-domain page and is cleared when changing domain pages; search text remains. Expose filter selection with `aria-pressed`.

Paginate catalogs, administrator memberships, and result-sharing organization selectors. Keep the existing 20-row operational pages, but use service-side counts to decide whether another page exists. Order paged rows with stable tie breakers. Show distinct messages for empty accounts and empty later pages, and label totals as account-wide or page-scoped. For inactive signed-in accounts, route to a clear access message at login while unexpected session failures still propagate.

## Alternatives

- Load all domain and organization records into a single selector: rejected because list sizes can grow without a bound.
- Infer another page from a full page of 20 rows: rejected because an exact multiple creates a false next link.
- Keep filters only in client state: rejected because navigation and reload lose the user's view.
- Use one cross-assessment score total: rejected because scores from different domains and versions are not comparable; existing per-attempt summaries remain.

## Consequences

Authorized records beyond former caps are reachable through page links. Counts add small read queries but keep next links and labels accurate. Track search currently filters the displayed domain page, which is stated in the control label. Browser review covered candidate filter navigation and admin later pages at 390px; large datasets and inactive-account behavior were reviewed in code only.
