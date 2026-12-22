"use client";
import { useState } from "react";
import { reply } from "./actions";
import type { Feedback } from "@/features/practice/coach";

export default function Conversation({
  topic,
  question,
}: {
  topic: string;
  question: string;
}) {
  const [turns, setTurns] = useState<{ answer: string; feedback: Feedback }[]>(
    [],
  );
  const [answer, setAnswer] = useState("");
  const [session, setSession] = useState<string>();
  const [rating, setRating] = useState<{ covered: number; total: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const done = turns.length === 3;
  async function send() {
    setBusy(true);
    setError("");
    try {
      const result = await reply(
        topic,
        [...turns.map((t) => t.answer), answer]
          .map((text) => text.trim().replace(/\s+/g, " "))
          .join("\n\n"),
        turns.map((t) => t.feedback.next),
        session,
      );
      if (result.error !== undefined) return setError(result.error);
      setSession(result.session);
      setRating(result.rating);
      setTurns([...turns, { answer, feedback: result.feedback }]);
      setAnswer("");
    } catch {
      setError("Feedback unavailable. Your answer is still here.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h2>{question}</h2>
      <div aria-live="polite">
        {turns.map(({ answer, feedback }, i) => (
          <div className="divider" key={i}>
            <p style={{ overflowWrap: "anywhere" }}>{answer}</p>
            <p className="eyebrow">
              {i === 2 ? "Study next" : "Coach feedback"}
            </p>
            <p>{feedback.observation}</p>
            <p>
              <strong>{feedback.next}</strong>
            </p>
          </div>
        ))}
      </div>
      {done ? (
        <>
          {rating && (
            <p className="divider">
              <strong>Practice rating · {rating.covered} of {rating.total} key points addressed.</strong>{" "}
              This counts the study points your answers mention. It does not check correctness and is never shown to employers or used for ranking.
            </p>
          )}
          <button onClick={() => { setTurns([]); setSession(undefined); setRating(null); }}>Practice again</button>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <label>
            Your answer · {turns.length + 1} of 3
            <textarea
              rows={6}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              disabled={busy}
              minLength={10}
              maxLength={780}
              required
            />
          </label>
          <p className="small muted">
            10–780 characters per answer. Use fictional examples only. Up to 30
            replies per UTC day.
          </p>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy || answer.trim().length < 10}>
            {busy ? "Reviewing…" : "Get feedback"}
          </button>
        </form>
      )}
    </section>
  );
}
