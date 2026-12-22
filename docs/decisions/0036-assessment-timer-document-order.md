# ADR 0036: Put assessment time before questions

Date: 2026-12-12 (Asia/Calcutta)
Status: accepted for local implementation.

The mobile layout placed the attempt monitor after all questions, hiding the time limit from the initial reading flow. Move the existing single countdown before the question grid in document order on every screen size. Reuse the existing styles, timer role, warning state and server deadline. Preserve the question map and progress monitor.

Alternatives: CSS reordering would disagree with reading order; duplicate timers would create redundant accessible content; a sticky overlay would risk covering questions at zoom. A single normal-flow timer is the smallest consistent change. It scrolls offscreen as candidates move down the page; persistent timing cues remain a possible usability follow-up.

The booking action's accessible name now starts with its visible label, “Book this time”, followed by the slot details. This supports voice navigation while retaining a distinct name for each slot. No authorization, scoring, timing or database policy changes are involved.
