# 0072 Verify ambiguous quiz writes

Accepted for local synthetic use on 2026-12-14.

A network failure can hide a committed save or final submission. Rolling back immediately could show an earlier choice even though a newer one will be graded. Replaying the write could replace an intervening edit in another tab.

Return the candidate's current selections from the locked attempt transaction, including the option just saved. On an unsuccessful or unreadable response, request the same attempt once through the existing authorized read. Apply the server snapshot and check the selected option, or open the existing result if the attempt has ended. A read can finalize an expired attempt under the existing deadline rules.

If neither response is available, show the last known choices and mark the change unconfirmed. A reload retrieves the server state. No background write queue, offline scoring, extra time or employer access is introduced. A snapshot cannot guarantee that a subsequent edit in another tab will not supersede it.
