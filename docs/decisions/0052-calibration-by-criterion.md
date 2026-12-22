# ADR 0052 · Show calibration disagreements by criterion

Accepted for synthetic development on 2026-12-13 (Asia/Calcutta).

An overall percentage can conceal a difference in how reviewers interpret one criterion. Preserve the overall exact-agreement definition. For each criterion group the submitted scores into five bins, from 0 to 4. For n reviewers there are n × (n − 1) / 2 unordered pairs. Apply the same formula to each bin and sum the results to count matching pairs. Round only after dividing all matches by all pairs. The largest gap is the highest occupied score minus the lowest.

This produces the same comparison count as iterating through every reviewer pair with less work as the reviewer pool grows. For scores 1, 3 and 3 on one criterion and unanimous scores on the other three, ten of twelve comparisons match. The overall display is 83% and the first criterion has one match in three and a two-point gap.

Only administrators see this aggregate for a synthetic case. Suppress criteria with fewer than two ratings. No reviewer identities or individual reviews are returned. Small samples can still be informative about individual differences. This view supports discussion of the rubric. Reviewer rankings, candidate score adjustments and automatic pass thresholds would require separate validation and are excluded.
