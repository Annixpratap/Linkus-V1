# 0065 Withdraw a specific quiz permission

Accepted for synthetic local use on 2026-12-14.

A candidate may revoke a permission in one tab and share again in another. Looking up the current permission by organization and result alone would let an old form withdraw the replacement. Filtering the withdrawal list to active employers would also hide permissions during a suspension.

Use the grant UUID shown when the form was rendered. Under the result lock, check the candidate, result, organization and unrevoked UUID together. Record the successful withdrawal and its grant ID in the same transaction. Stale or foreign submissions produce no withdrawal event.

Keep existing permissions visible to the owner when an organization becomes inactive or the six-month window closes. After expiry, list only outstanding permissions. Employer reads and new grants remain subject to the existing eligibility checks. Withdrawal needs no new display name.

Automatic deletion on expiry would discard permission history. Retaining the row preserves the audit trail and allows explicit withdrawal without extending access. Re-sharing after withdrawal creates a fresh UUID and clears prior recruiting state.
