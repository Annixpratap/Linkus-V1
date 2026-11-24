"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { operateAttempt } from "@/features/assessments/service";
type Attempt = Awaited<ReturnType<typeof operateAttempt>>;
export default function Quiz({ attempt }: { attempt: Attempt }) {
  const router = useRouter();
  const [answers, setAnswers] = useState(attempt.answers);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("All saved answers are loaded.");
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
        const response = await fetch(`/api/attempts/${attempt.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ operation: "read" }),
          signal: AbortSignal.timeout(10000),
        });
        const data = await response.json();
        if (!disposed && data.resultId)
          router.replace(`/results/${data.resultId}`);
        else if (!disposed)
          setMessage(
            "Time is up. Waiting for the server to finalize saved answers…",
          );
      } catch {
        if (!disposed)
          setMessage("Time is up. Reconnecting to retrieve your result…");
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
    operation: string,
    answer?: { questionId: string; optionId: string },
  ) {
    const previous = answers;
    if (answer)
      setAnswers((prev) => ({ ...prev, [answer.questionId]: answer.optionId }));
    setBusy(true);
    setMessage("Saving…");
    try {
      const response = await fetch(`/api/attempts/${attempt.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operation, answer }),
        signal: AbortSignal.timeout(15000),
      });
      const data = await response.json();
      if (data.resultId) {
        router.push(`/results/${data.resultId}`);
        return;
      }
      if (!response.ok) throw new Error(data.error ?? "The attempt has ended");
      if (answer)
        setAnswers((prev) => ({
          ...prev,
          [answer.questionId]: answer.optionId,
        }));
      setMessage("Saved. You can safely refresh this page.");
    } catch (error) {
      if (answer) setAnswers(previous);
      setMessage(
        error instanceof Error ? error.message : "Unable to save. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p className="eyebrow">Official assessment · Version {attempt.version}</p>
      <h1>{attempt.title}</h1>
      <p className="lead">
        Choose one answer per question. Your answers save as you go.
      </p>
      <div className="split">
        <section className="card">
          {attempt.questions.map((q, index) => (
            <fieldset key={q.id} disabled={busy || seconds === 0}>
              <legend>
                {index + 1}. {q.text}
              </legend>
              <span className="badge">{q.topic}</span>
              {q.options.map((o) => (
                <label className="option" key={o.id}>
                  <input
                    type="radio"
                    name={q.id}
                    checked={answers[q.id] === o.id}
                    onChange={() =>
                      request("save", { questionId: q.id, optionId: o.id })
                    }
                  />
                  {o.text}
                </label>
              ))}
            </fieldset>
          ))}
          <button
            disabled={busy || seconds === 0}
            onClick={() => request("submit")}
          >
            Submit assessment
          </button>
          <p className="small muted">
            Submission is final. Unanswered questions receive zero points.
          </p>
        </section>
        <aside className="card sticky">
          <h2>Your progress</h2>
          <div className="stat">
            {Object.keys(answers).length} / {attempt.questions.length}
          </div>
          <p className="muted">questions answered</p>
          <div className="stat" aria-label="Time remaining">
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </div>
          <p className="muted">remaining · server-enforced deadline</p>
          <p role="status" aria-live="polite">
            {message}
          </p>
          <div className="notice">
            At the deadline, only answers already saved on the server count.
          </div>
        </aside>
      </div>
    </>
  );
}
