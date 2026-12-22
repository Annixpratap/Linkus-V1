# ADR 0041 — Candidate experience and assessment feedback

Accepted for local use on 2026-12-12. The owner requested a new palette, a minimal homepage with visual examples and a way to rate quizzes and project discussions. Visual acceptance and threshold calibration are open.

## Design

Replace the green hero in ADR 0012 with a pale canvas, navy ink and cobalt controls. The original SVG illustrates the participants in an interview. A four-stage example follows one project from profile to feedback. This lets candidates see what the interviewer asks and how the sample score is earned. Separate feature tiles would make the connection between stages harder to follow. DM Sans and Newsreader are served locally with their OFL licenses.

## Quiz feedback

For a finalized quiz, use the server's earned points divided by available points. The proposed thresholds are 90% for Excellent, 75% for Strong, 50% for Developing and Foundations below 50%. Apply thresholds to the exact fraction. Display the percentage to one decimal place, truncating at a boundary to avoid promoting a lower result through rounding. Suggest a topic with the lowest fraction of available points among imperfect topics. A perfect result skips remediation.

These labels describe a single quiz version and are visible to its owner. They confer no role eligibility. Percentile ranks and Elo would require calibrated comparisons across users and content. Preserve the existing points, attempt and sharing rules.

## Project discussion

The profile is preparation material. Award no points for a college name, public repository, uploaded résumé or volume of projects. An interviewer can ask the candidate to explain a change, draw a component boundary, show a test or reproduce a result. Accept sanitized examples for private work. Record the evidence for the selected anchor. Missing evidence because the interviewer skipped a prompt requires follow-up before rating.

The proposed project template gives 25 points for ownership, 35 for technical decisions, 25 for testing and reliability, and 15 for impact and reflection. Each has five observable anchors. A rating of 3 out of 4 on technical decisions earns 26.25 points. The existing service totals weighted ratings and requires review before publication. Quizzes, recordings and profile completion add no bonus. The example ratings 4, 3, 3, 2 yield 77.5 out of 100.

Administrators can edit the template when drafting a new rubric. Existing published rubrics retain their original criteria. Use independent reviews of synthetic projects to check scorer agreement before adopting this template for real candidates. Avoid comparing different domains or rubric versions as interchangeable.
