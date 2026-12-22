# 0071 Keep quiz time and save feedback in view

Accepted for local use on 2026-12-14.

The timer from [ADR 0036](0036-assessment-timer-document-order.md) scrolled away after the first few questions. Mobile candidates had to pass the final question to check whether a failed save had reverted their selection.

Keep the single timer before the questions. Place save status next to it, with polite announcements for state changes and live announcements off for the clock. Let the main navigation scroll away during timed attempts so only one horizontal bar stays pinned. Reserve space when jumping to questions or moving focus backward. Keep the progress and question map in the side column on wider screens.

A second sticky navigation row would cover more of a small screen. Floating error messages could obscure answer controls. The compact bar uses short text and color together. This changes presentation only. The database deadline, scoring, and behavior on expiry are unchanged.
