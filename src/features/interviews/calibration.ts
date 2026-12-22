type Review = { ratings: { criterionId: string; rating: number }[] };
type Criterion = { id: string; title: string };

export function calibrationSummary(criteria: Criterion[], reviews: Review[]) {
  const buckets = new Map(criteria.map(({ id }) => [id, [0, 0, 0, 0, 0]]));
  for (const { ratings } of reviews) {
    for (const { criterionId, rating } of ratings) {
      const scores = buckets.get(criterionId);
      if (scores) scores[rating]++;
    }
  }
  let exact = 0;
  let comparisons = 0;
  const breakdown = criteria.flatMap(({ id, title }) => {
    const counts = buckets.get(id)!;
    const total = counts.reduce((sum, n) => sum + n, 0);
    if (total < 2) return [];
    // Count unordered pairs once, including pairs with identical ratings.
    const pairs = (total * (total - 1)) / 2;
    const matches = counts.reduce((sum, n) => sum + (n * (n - 1)) / 2, 0);
    const gap = counts.findLastIndex(Boolean) - counts.findIndex(Boolean);
    exact += matches;
    comparisons += pairs;
    return [{ id, title, pairs, matches, gap }];
  });
  return {
    reviewerCount: reviews.length,
    exactAgreement: comparisons
      ? Math.round((exact / comparisons) * 100)
      : null,
    breakdown,
  };
}
