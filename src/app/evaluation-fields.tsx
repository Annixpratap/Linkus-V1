type Criterion = {
  title: string;
  anchor0: string;
  anchor1: string;
  anchor2: string;
  anchor3: string;
  anchor4: string;
};

export function EvaluationFields({
  id,
  criterion,
  rating,
  observation,
}: {
  id: string;
  criterion: Criterion;
  rating?: number;
  observation?: string | null;
}) {
  const levels = [
    criterion.anchor0,
    criterion.anchor1,
    criterion.anchor2,
    criterion.anchor3,
    criterion.anchor4,
  ];
  return (
    <>
      <input name="criterionId" type="hidden" value={id} />
      <label className="criterion-rating">
        Rating
        <select
          aria-label={`Rating · ${criterion.title}`}
          name={`rating:${id}`}
          required
          defaultValue={rating ?? ""}
        >
          <option disabled value="">
            Choose a rating
          </option>
          {levels.map((anchor, level) => (
            <option
              key={level}
              value={level}
              aria-label={`${level} of 4 · ${anchor}`}
            >
              {level} / 4
            </option>
          ))}
        </select>
        <span aria-live="polite">
          {levels.map((anchor, level) => (
            <span key={level}>{anchor}</span>
          ))}
        </span>
      </label>
      <details className="rating-levels small">
        <summary>Compare rating levels for {criterion.title}</summary>
        <ol start={0}>
          {levels.map((anchor, level) => (
            <li key={level}>
              <strong>{level}/4</strong>
              {anchor}
            </li>
          ))}
        </ol>
      </details>
      <label>
        Observation for the candidate (optional)
        <textarea
          aria-label={`Observation for the candidate · ${criterion.title}`}
          name={`observation:${id}`}
          maxLength={2000}
          rows={3}
          defaultValue={observation ?? ""}
        />
      </label>
    </>
  );
}
