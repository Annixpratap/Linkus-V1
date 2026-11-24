import { describe, expect, it } from "vitest";
import { scoreQuiz } from "../src/features/assessments/scoring";
const questions = Array.from({ length: 10 }, (_, i) => ({
  id: `q${i}`,
  topic: i < 5 ? "A" : "B",
  points: 1,
  options: [
    { id: "yes", correct: true },
    { id: "no", correct: false },
  ],
}));
describe("quiz scoring", () => {
  it("seven correct answers produce 70%, with topic counts", () => {
    const result = scoreQuiz(
      questions,
      Object.fromEntries(questions.map((q, i) => [q.id, i < 7 ? "yes" : "no"])),
    );
    expect(result.percentage).toBe(70);
    expect(result.points).toBe(7);
    expect(result.breakdown.B).toEqual({
      correct: 2,
      total: 5,
      points: 2,
      maxPoints: 5,
    });
  });
  it("unanswered or unknown options score zero", () =>
    expect(scoreQuiz(questions, { q0: "unknown" }).percentage).toBe(0));
  it("all correct scores 100%", () =>
    expect(
      scoreQuiz(
        questions,
        Object.fromEntries(questions.map((q) => [q.id, "yes"])),
      ).percentage,
    ).toBe(100));
  it("handles topic names that overlap object property names", () =>
    expect(
      scoreQuiz([{ ...questions[0], topic: "constructor" }], { q0: "yes" })
        .breakdown.constructor,
    ).toEqual({ correct: 1, total: 1, points: 1, maxPoints: 1 }));
  it("rejects zero possible points and ambiguous keys", () => {
    expect(() => scoreQuiz([], {})).toThrow();
    expect(() => scoreQuiz([{ ...questions[0], points: 0 }], {})).toThrow();
    expect(() =>
      scoreQuiz(
        [
          {
            ...questions[0],
            options: [
              { id: "x", correct: true },
              { id: "y", correct: true },
            ],
          },
        ],
        {},
      ),
    ).toThrow();
  });
});
