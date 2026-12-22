# ADR 0058 · Report transcript coverage by speaker

Accepted for local synthetic use on 2026-12-14 (Asia/Calcutta).

One undecodable feed used to discard both speakers' text. Retry a failed feed once independently. Only include lines from feeds processed through the end. Keep a failed feed distinct from a completed pass that returned no words. Neither outcome establishes what a participant said or affects ratings. If both feeds fail, retain the existing failure and restart recovery behavior.

Publish coverage and sorted lines together in one atomic replacement. Continue reading original line arrays without inferring coverage. Avoid adding recovered lines after publication because corrections reference line positions. Retrying only missing audio after publication would require a stable correction identity scheme. The same access checks and 24-hour expiry apply.
