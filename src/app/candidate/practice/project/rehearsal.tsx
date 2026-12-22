"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { projectRubric } from "@/features/interviews/project-rubric";
import styles from "./rehearsal.module.css";

type Project = { title: string; description: string };
const sample = {
  title: "Example · Checkout retries",
  description:
    "You added request IDs to a bookstore checkout and tested simultaneous retries. Duplicate orders fell from 12 to 1 per week.",
};

export default function Rehearsal({ projects }: { projects: Project[] }) {
  const choices = [...projects, sample];
  const [selected, select] = useState(0);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState(() => projectRubric.map(() => ""));
  const [editing, setEditing] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const project = choices[selected] ?? sample;
  const criterion = projectRubric[step];
  const started = step > 0 || answers.some(Boolean);

  function move(index: number, edit = false) {
    setStep(index);
    setEditing(edit);
    requestAnimationFrame(() => heading.current?.focus());
  }

  return (
    <div className={styles.layout}>
      <aside>
        <label htmlFor="practice-project">Choose a project</label>
        <select
          id="practice-project"
          disabled={started}
          value={selected}
          onChange={(e) => select(Number(e.target.value))}
        >
          {choices.map((p, i) => (
            <option key={i} value={i}>
              {p.title}
            </option>
          ))}
        </select>
        {!started && (
          <Link href="/candidate/profile#projects-heading">
            {projects.length ? "Manage saved projects" : "Add your own project"}
          </Link>
        )}
        {project.description.length > 160 ? (
          <details className={styles.text} key={selected}>
            <summary>Read project brief</summary>
            <p className={styles.text}>{project.description}</p>
          </details>
        ) : (
          <p className={styles.text}>{project.description}</p>
        )}
        {started && (
          <button
            className="secondary"
            onClick={() => {
              if (
                window.confirm("Discard your draft answers and start over?")
              ) {
                setAnswers(projectRubric.map(() => ""));
                move(0);
              }
            }}
          >
            Start over
          </button>
        )}
      </aside>
      <section aria-labelledby="rehearsal-step">
        <p className="eyebrow">
          {criterion
            ? `Question ${step + 1} of ${projectRubric.length}`
            : "Self-review"}
        </p>
        <h2 tabIndex={-1} id="rehearsal-step" ref={heading}>
          {criterion?.title ?? "Review your answers"}
        </h2>
        {criterion ? (
          <>
            <label htmlFor="project-answer" className={styles.prompt}>
              {criterion.description}
            </label>
            <textarea
              id="project-answer"
              key={step}
              rows={5}
              maxLength={1600}
              autoComplete="off"
              spellCheck={false}
              value={answers[step]}
              onChange={(e) =>
                setAnswers(
                  answers.map((text, i) =>
                    i === step ? e.target.value : text,
                  ),
                )
              }
            />
            <div className="row-start">
              {step > 0 && !editing && (
                <button className="secondary" onClick={() => move(step - 1)}>
                  Back
                </button>
              )}
              <button
                disabled={!answers[step].trim()}
                onClick={() => move(editing ? projectRubric.length : step + 1)}
              >
                {editing || step === projectRubric.length - 1
                  ? "Review answers"
                  : "Next question"}
              </button>
            </div>
          </>
        ) : (
          <>
            <p>
              For each answer, compare what you wrote with the evidence an
              interviewer looks for.
            </p>
            {projectRubric.map((item, i) => (
              <section className="divider" key={item.title}>
                <div className="row">
                  <h3>{item.title}</h3>
                  <button
                    className="secondary"
                    aria-label={`Edit ${item.title}`}
                    onClick={() => move(i, true)}
                  >
                    Edit
                  </button>
                </div>
                <p className={styles.text}>{answers[i]}</p>
                <p className="muted">
                  <strong>Strong evidence</strong> · {item.anchors[4]}
                </p>
              </section>
            ))}
          </>
        )}
      </section>
    </div>
  );
}
