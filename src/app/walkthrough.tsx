"use client";
import { useState, type CSSProperties } from "react";
import { projectRubric } from "@/features/interviews/project-rubric";
import { quizFeedback } from "@/features/assessments/feedback";
const steps = [
  [
    "Profile",
    "Pick a project",
    "Describe the problem, what you owned and the result. Your assigned interviewer can use this to prepare.",
  ],
  [
    "Quiz",
    "Practice before you’re rated",
    "Try a private mock interview and get feedback. Take an optional timed quiz to show your subject knowledge.",
  ],
  [
    "Interview",
    "Interview with a professional",
    "Explain a trade-off to an interviewer in your domain. If you both agree to recording, you can revisit the transcript.",
  ],
  [
    "Review",
    "Choose who can find you",
    "List your reviewed interview with selected companies. Include a project, optional quiz reports and a line from your own transcript. Respond to interested recruiters in Linkus.",
  ],
];
const ratings = [4, 3, 3, 2];
const fill = (share: number) => ({ "--w": share * 100 + "%" }) as CSSProperties;
export default function Walkthrough() {
  const [index, select] = useState(0);
  const score = projectRubric.reduce(
    (n, c, i) => n + (c.weight * ratings[i]) / 4,
    0,
  );
  return (
    <section className="walk band" id="how-it-works" style={{ "--band": "var(--panel)" } as CSSProperties}>
      <div>
        <p className="eyebrow">How it works</p>
        <h2>From your project to a hiring conversation.</h2>
        <div
          className="steps"
          role="group"
          aria-label="Example interview stages"
        >
          {steps.map(([name, title, body], i) => (
            <div key={name}>
              <button onClick={() => select(i)} aria-pressed={index === i}>
                <span>{i + 1}</span>
                {title}
              </button>
              {index === i && <p>{body}</p>}
            </div>
          ))}
        </div>
      </div>
      <div className="example" aria-live="polite">
        <div className="example-head">
          <span>Example · Machine learning</span>
          <span>Step {index + 1} of 4</span>
        </div>
        {index === 0 ? (
          <>
            <h3>Forecasting bike demand</h3>
            <p>
              I built a model to predict hourly rentals at 12 stations. A random
              train-test split made the model look better than it was.
            </p>
            <h4>My contribution</h4>
            <p>
              I rebuilt the evaluation around time, training on past rides and
              testing on the following month.
            </p>
          </>
        ) : index === 1 ? (
          <>
            <h3>8 / 10 points · {quizFeedback(8, 10, {}).label}</h3>
            <dl>
              <div style={fill(1)}>
                <dt>Feature engineering</dt>
                <dd>4 / 4</dd>
              </div>
              <div style={fill(1)}>
                <dt>Model evaluation</dt>
                <dd>3 / 3</dd>
              </div>
              <div style={fill(1 / 3)}>
                <dt>Data leakage</dt>
                <dd>1 / 3</dd>
              </div>
            </dl>
            <p>Review how future information can slip into training data.</p>
          </>
        ) : index === 2 ? (
          <>
            <h3>Interview excerpt</h3>
            <h4>Interviewer · 08:12</h4>
            <p>Why did you change the way you split the data?</p>
            <h4>Candidate · 08:25</h4>
            <p>
              Random sampling let the model learn from rides that happened after
              the day we were trying to predict.
            </p>
          </>
        ) : (
          <>
            <h3>{score} / 100</h3>
            <dl>
              {projectRubric.map((c, i) => (
                <div key={c.title} style={fill(ratings[i] / 4)}>
                  <dt>{c.title}</dt>
                  <dd>{ratings[i]} / 4</dd>
                </div>
              ))}
            </dl>
            <p>
              Next time, compare your forecast against a simple baseline to show
              the size of the improvement.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
