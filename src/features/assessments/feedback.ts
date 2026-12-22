export const quizBands = [
  {
    minimum: 90,
    label: "Excellent",
    advice: "Try explaining the hardest concept with an example of your own.",
  },
  {
    minimum: 75,
    label: "Strong",
    advice: "Apply the concepts to a small project and test an edge case.",
  },
  {
    minimum: 50,
    label: "Developing",
    advice: "Work through a new example before moving to a harder topic.",
  },
  {
    minimum: 0,
    label: "Foundations",
    advice: "Revisit the core concepts and work through a guided example.",
  },
] as const;

export function quizFeedback(
  points: number,
  maxPoints: number,
  topics: Record<string, { points: number; maxPoints: number }>,
) {
  if (
    !Number.isFinite(points) ||
    !Number.isFinite(maxPoints) ||
    maxPoints <= 0 ||
    points < 0 ||
    points > maxPoints
  )
    throw new Error("Invalid quiz result");
  const band = quizBands.find((b) => points * 100 >= b.minimum * maxPoints)!;
  const review = Object.entries(topics)
    .filter(([, t]) => t.maxPoints > 0 && t.points < t.maxPoints)
    .sort(([, a], [, b]) => a.points / a.maxPoints - b.points / b.maxPoints)[0];
  return { ...band, review: review?.[0] };
}
