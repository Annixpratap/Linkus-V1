"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { operateAttempt } from "@/features/assessments/service";

type Attempt = Awaited<ReturnType<typeof operateAttempt>>;
type Answer = { questionId: string; optionId: string };

async function postAttempt(id: string, operation: "save" | "submit" | "read", answer?: Answer) {
  const response = await fetch(`/api/attempts/${id}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ operation, answer }),
    signal: AbortSignal.timeout(operation === "read" ? 10000 : 15000),
  });
  const data: Attempt = await response.json();
  // A late save returns the already finalized result with a conflict status.
  if (data.id !== id || !data.answers ||
      (!response.ok && !(response.status === 409 && data.resultId))) {
    throw new Error("Attempt response unavailable");
  }
  return data;
}

export default function Quiz({ attempt }: { attempt: Attempt }) {
  const router = useRouter();
  const [answers, setAnswers] = useState(attempt.answers);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Ready");
  const [failed, setFailed] = useState(false);
  const [seconds, setSeconds] = useState(
    Math.max(
      0,
      Math.floor(
        (Date.parse(attempt.deadline) - Date.parse(attempt.serverNow)) / 1000,
      ),
    ),
  );
  const started = useRef(0);
  const expiring = useRef(false);
  const submissionReview = useRef<HTMLDialogElement>(null);
  const refocus = useRef<HTMLInputElement | null>(null);

  // Runs after React has re-enabled the questions, so the control can take focus.
  // Focus the candidate moved elsewhere during the save is left alone.
  useEffect(() => {
    if (busy) return;
    const control = refocus.current;
    refocus.current = null;
    if (control?.isConnected && document.activeElement === document.body &&
        !control.matches(":disabled")) {
      control.focus();
    }
  }, [busy]);

  useEffect(() => {
    started.current = performance.now();
    const timer = setInterval(
      () =>
        setSeconds(
          Math.max(
            0,
            Math.floor(
              (Date.parse(attempt.deadline) -
                Date.parse(attempt.serverNow) -
                (performance.now() - started.current)) /
                1000,
            ),
          ),
        ),
      1000,
    );
    return () => clearInterval(timer);
  }, [attempt.deadline, attempt.serverNow]);

  useEffect(() => {
    if (seconds > 0) return;
    let disposed = false;
    async function finalizeExpired() {
      if (expiring.current) return;
      expiring.current = true;
      try {
        const data = await postAttempt(attempt.id, "read");
        if (!disposed && data.resultId)
          router.replace(`/results/${data.resultId}`);
        else if (!disposed)
          setMessage("Time is up. Finalizing…");
      } catch {
        if (!disposed)
          setMessage("Time is up. Reconnecting…");
      } finally {
        expiring.current = false;
      }
    }
    void finalizeExpired();
    const retry = setInterval(finalizeExpired, 3000);
    return () => {
      disposed = true;
      clearInterval(retry);
    };
  }, [seconds, attempt.id, router]);

  async function request(
    operation: "save" | "submit",
    answer?: Answer,
    answerControl?: HTMLInputElement,
  ) {
    refocus.current =
      answerControl && answerControl === document.activeElement ? answerControl : null;
    const previous = answers;
    if (answer)
      setAnswers((prev) => ({ ...prev, [answer.questionId]: answer.optionId }));
    setBusy(true);
    setFailed(false);
    setMessage(answer ? "Saving…" : "Submitting…");
    try {
      let data: Attempt;
      try {
        data = await postAttempt(attempt.id, operation, answer);
      } catch {
        // The write may already have committed. Never repeat it automatically.
        setMessage("Checking saved answers…");
        data = await postAttempt(attempt.id, "read");
      }
      if (data.resultId) {
        router.push(`/results/${data.resultId}`);
        return;
      }
      setAnswers(data.answers);
      if (answer && data.answers[answer.questionId] === answer.optionId) {
        setMessage("Saved.");
      } else {
        setFailed(true);
        setMessage(answer ? "Save failed. Try again." : "Submission unavailable. Try again.");
      }
    } catch {
      if (answer) setAnswers(previous);
      setFailed(true);
      setMessage("Unconfirmed. Reload to check.");
    } finally {
      setBusy(false);
    }
  }

  const answeredCount = Object.keys(answers).length;
  const totalCount = attempt.questions.length;
  const remaining = totalCount - answeredCount;
  const firstMissing = attempt.questions.findIndex(question => !answers[question.id]);

  function reviewQuestion() {
    submissionReview.current?.close();
    const question = attempt.questions[firstMissing];
    if (!question) return;
    const group = document.getElementById(`question-${question.id}`);
    group?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
    group?.scrollIntoView({ block: "start", behavior: "instant" });
  }

  const progressPct = totalCount ? (answeredCount / totalCount) * 100 : 0;
  const lowTime = seconds <= 120;

  return (
    <>
      <div className="row" style={{ marginBottom: 8 }}>
        <div>
          <p className="eyebrow">
            Official assessment · Version {attempt.version}
          </p>
          <h1>{attempt.title}</h1>
        </div>
      </div>
      <p className="lead">
        Choose one answer per question. Wait for “Saved” before leaving the page.
      </p>

      <div className={`quiz-deadline ${lowTime ? "is-warning" : ""}`}>
        <div className="small muted">Time left</div>
        <div
          className="stat"
          role="timer"
          aria-live="off"
          aria-label={`Time remaining ${Math.floor(seconds / 60)} minutes ${seconds % 60} seconds`}
        >
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </div>
        <p role="status" aria-live="polite" aria-atomic="true"
          className={`quiz-save-status${failed ? " is-error" : ""}`}>
          {message}
        </p>
      </div>

      <div className="split quiz-workspace">
        <div>
          {attempt.questions.map((q, index) => (
            <fieldset
              key={q.id}
              id={`question-${q.id}`}
              disabled={busy || seconds === 0}
            >
              <legend>
                {index + 1}. {q.text}
              </legend>
              <div className="row" style={{ marginBottom: 12 }}>
                <span className="badge badge-brand" style={{ marginBottom: 0 }}>
                  {q.topic}
                </span>
                <span className="small muted">
                  {answers[q.id] ? "Answered" : "Not answered"}
                </span>
              </div>
              {q.options.map((o) => (
                <label className="option" key={o.id}>
                  <input
                    type="radio"
                    name={q.id}
                    checked={answers[q.id] === o.id}
                    onChange={(event) =>
                      request(
                        "save",
                        { questionId: q.id, optionId: o.id },
                        event.currentTarget,
                      )
                    }
                  />
                  <span>{o.text}</span>
                </label>
              ))}
            </fieldset>
          ))}

          <section className="card">
            <div className="row">
              <div>
                <h2 style={{ marginBottom: 4 }}>
                  {remaining ? `${remaining} unanswered ${remaining === 1 ? "question" : "questions"}` : "All questions answered"}
                </h2>
                <p className="small muted" style={{ marginBottom: 0 }}>
                  Submission is final. Unanswered questions receive zero points.
                </p>
              </div>
              <button
                disabled={busy || seconds === 0}
                aria-haspopup={remaining ? "dialog" : undefined}
                onClick={() => remaining ? submissionReview.current?.showModal() : request("submit")}
              >
                Submit assessment
              </button>
            </div>
            {remaining > 0 && seconds > 0 && (
              <dialog
                ref={submissionReview}
                className="quiz-review"
                aria-labelledby="submission-review-title"
                aria-describedby="submission-review-rules"
              >
                <p className="eyebrow">Final submission</p>
                <h2 id="submission-review-title">
                  {remaining === 1 ? "One question is unanswered" : `${remaining} questions are unanswered`}
                </h2>
                <p id="submission-review-rules">
                  Unanswered questions earn zero points. You cannot change your answers after submitting.
                </p>
                <p className="small muted tabular">
                  Time remaining {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
                </p>
                <div className="row">
                  <button type="button" onClick={reviewQuestion}>Go to question {firstMissing + 1}</button>
                  <button type="button" className="secondary" disabled={busy} onClick={() => {
                    submissionReview.current?.close();
                    void request("submit");
                  }}>
                    Submit anyway
                  </button>
                </div>
              </dialog>
            )}
          </section>
        </div>

        <aside className="card sticky">
          <h2>Attempt monitor</h2>

          <div style={{ marginBottom: 16 }}>
            <div className="row" style={{ marginBottom: 6 }}>
              <span className="small muted">Completion</span>
              <span className="stat" style={{ fontSize: "1.25rem" }}>
                {answeredCount} / {totalCount}
              </span>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div style={{ marginBottom: 14 }}>
            <div className="small" style={{ fontWeight: 600 }}>
              Question map
            </div>
            <nav className="q-nav-grid" aria-label="Assessment questions">
              {attempt.questions.map((q, idx) => (
                <a
                  key={q.id}
                  href={`#question-${q.id}`}
                  className={`q-nav-item ${answers[q.id] ? "q-nav-item-done" : ""}`}
                  aria-label={`Question ${idx + 1}, ${answers[q.id] ? "answered" : "not answered"}`}
                >
                  {idx + 1}
                </a>
              ))}
            </nav>
          </div>

          <div className="notice" style={{ margin: 0 }}>
            At the deadline, only answers already saved on the server count.
          </div>
        </aside>
      </div>
    </>
  );
}
