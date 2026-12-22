import { expect, it } from "vitest";
import { quizFeedback } from "../src/features/assessments/feedback";
import { projectRubric } from "../src/features/interviews/project-rubric";
it("assigns bands from earned points before rounding and suggests the lowest weighted topic", () => {
  expect(quizFeedback(899, 1000, {}).label).toBe("Strong");
  expect(quizFeedback(9, 10, {}).label).toBe("Excellent");
  expect(
    quizFeedback(3, 4, {
      A: { points: 2, maxPoints: 3 },
      B: { points: 3, maxPoints: 6 },
    }).review,
  ).toBe("B");
  expect(quizFeedback(1, 2, {}).label).toBe("Developing");
  expect(quizFeedback(0, 10, {}).label).toBe("Foundations");
  expect(
    quizFeedback(10, 10, { A: { points: 1, maxPoints: 1 } }).review,
  ).toBeUndefined();
});
it("covers a complete project review with five anchors per criterion", () => {
  expect(projectRubric.reduce((sum, c) => sum + c.weight, 0)).toBe(100);
  for (const c of projectRubric) expect(new Set(c.anchors).size).toBe(5);
});
