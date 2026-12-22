# ADR 0045 — One official evaluation per interview

Accepted for synthetic use on 2026-12-13 (Asia/Calcutta)

The interviewer screen already excludes a session after submission. The service previously checked duplicates by rubric version, so a second rubric could create another first revision. Candidate views choose one latest evaluation per session. Multiple unrelated first revisions make that choice ambiguous.

Check the whole session under its row lock at submission and publication. Require each correction to reference the latest published revision, including when publishing a previously submitted correction. Filter superseded evidence from recruiting reads and actions. Keep historical rows unchanged. An alternative allowing several independent assessments would need separate candidate selection, correction chains and grants for each.

The isolated project review test uses two synthetic reviewers with three equal criterion ratings out of four. Changing ownership from three to four adds 6.25 points to a score of 75. It checks recalculation, correction authorization, denial of duplicate submissions under a different rubric, privacy and fresh grant behavior. These fixtures verify arithmetic and access control. Independent reviewer agreement on real project examples still needs assessment.
