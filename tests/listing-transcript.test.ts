import { describe, expect, it } from "vitest";
import { fullTranscript } from "../src/features/recruiting/transcript";

const report = (corrections: Record<string, { status: string; wording: string }> = {}) => ({
  role: "candidate",
  lines: [
    { speaker: "interviewer", text: "Walk me through the model." },
    { speaker: "candidate", text: "We used gradient boosting." },
    { speaker: "system", text: "ignored" },
  ],
  corrections,
});

describe("fullTranscript", () => {
  it("labels both speakers by role and drops other lines", () => {
    expect(fullTranscript(report())).toEqual([
      { speaker: "Interviewer", text: "Walk me through the model." },
      { speaker: "Candidate", text: "We used gradient boosting." },
    ]);
  });
  it("applies accepted corrections and ignores declined ones", () => {
    expect(fullTranscript(report({ "1": { status: "accepted", wording: "We used LightGBM." },
      "0": { status: "declined", wording: "x" } }))?.map(l => l.text))
      .toEqual(["Walk me through the model.", "We used LightGBM."]);
  });
  it("refuses publication while a correction is pending", () => {
    expect(fullTranscript(report({ "1": { status: "pending", wording: "x" } }))).toBeNull();
  });
  it("refuses an interviewer's view or a missing report", () => {
    expect(fullTranscript({ ...report(), role: "interviewer" })).toBeNull();
    expect(fullTranscript(null)).toBeNull();
  });
});
