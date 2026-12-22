# 0077 Load rescheduling controls on demand

Accepted for local use on 2026-12-22.

Every changeable session used to filter the same slots, format every matching time and render a select even when the session was collapsed. Pages grew with the product of session count and slot count.

Group open slots by domain and format them once in the shared schedule. Reuse the same choices across matching sessions. Mount the select and form only when the participant chooses **Change interview time**. Closing the picker discards an unsubmitted selection.

An extra endpoint would require another request and a second authorization path. Passing the existing choices keeps the initial data bounded by the availability query. Availability can change while the page is open. The existing server transaction still checks eligibility, domain, overlap, time limits and the one-change rule.
