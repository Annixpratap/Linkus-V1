# 0069 Review a timed quiz before starting

Accepted for local use on 2026-12-14.

An accidental catalog click used the candidate's only attempt at a version. The catalog now opens a native dialog for new quizzes. It identifies the version, time limit, question count, scoring and effect of leaving the page. The first focused control is Cancel. Escape and Cancel return focus to the opener without submitting a form.

Only Start quiz invokes the existing action. While it is pending, disable both controls and prevent dismissal to avoid implying the request can be recalled. Server errors stay inside the dialog. The server still checks eligibility and uses the published version and database clock. The review is a user interface safeguard, not a new authorization boundary.

A separate page would add a navigation step and lose the reader's position in the catalog. A browser confirmation prompt would offer limited control over wording and initial focus. Keep resume and result links direct so returning candidates do not have to confirm again.
