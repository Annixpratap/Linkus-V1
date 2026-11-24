export type ScoringQuestion = {
  id: string;
  topic: string;
  points: number;
  options: { id: string; correct: boolean }[];
};
export function scoreQuiz(
  questions: ScoringQuestion[],
  answers: Record<string, string>,
) {
  if (
    !questions.length ||
    questions.some(
      (q) =>
        !Number.isInteger(q.points) ||
        q.points <= 0 ||
        q.options.filter((o) => o.correct).length !== 1,
    )
  )
    throw new Error("Invalid scoring configuration");
  const breakdown: Record<
    string,
    { correct: number; total: number; points: number; maxPoints: number }
  > = Object.create(null);
  let points = 0;
  let maxPoints = 0;
  for (const q of questions) {
    const correct = q.options.some((o) => o.id === answers[q.id] && o.correct);
    points += correct ? q.points : 0;
    maxPoints += q.points;
    const bucket = breakdown[q.topic] ?? {
      correct: 0,
      total: 0,
      points: 0,
      maxPoints: 0,
    };
    bucket.total++;
    bucket.maxPoints += q.points;
    if (correct) {
      bucket.correct++;
      bucket.points += q.points;
    }
    breakdown[q.topic] = bucket;
  }
  return {
    points,
    maxPoints,
    percentage: (points / maxPoints) * 100,
    breakdown,
  };
}
