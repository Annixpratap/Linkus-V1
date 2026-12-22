"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { beginQuiz, type ActionState } from "@/app/actions";

type QuizDetails = {
  title: string;
  version: number;
  versionId: string;
  minutes: number;
  questions: number;
};

export default function QuizReview(details: QuizDetails) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        type="button"
        ref={trigger}
        aria-haspopup="dialog"
        aria-label={`Review quiz · ${details.title} · version ${details.version}`}
        onClick={() => setOpen(true)}
      >
        Review quiz
      </button>
      {open && (
        <ReviewDialog {...details} onClose={() => {
          setOpen(false);
          trigger.current?.focus();
        }} />
      )}
    </>
  );
}

function ReviewDialog({
  title, version, versionId, minutes, questions, onClose,
}: QuizDetails & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [state, submit, pending] = useActionState<ActionState, FormData>(
    beginQuiz, { kind: "idle", message: "" },
  );

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="quiz-review"
      aria-labelledby={id}
      aria-describedby={`${id}-rules`}
      onCancel={event => { if (pending) event.preventDefault(); }}
      onClose={onClose}
    >
      <p className="eyebrow">Before you start · Version {version}</p>
      <h2 id={id}>{title}</h2>
      <div id={`${id}-rules`}>
        <p><strong>{questions} questions · {minutes} {minutes === 1 ? "minute" : "minutes"} · One attempt</strong></p>
        <p>The timer starts when you select <strong>Start quiz</strong>. It keeps running if you leave. You can return before the deadline.</p>
        <p>When time runs out, your saved answers count. Each correct answer earns one point. Wrong or unanswered questions earn zero.</p>
      </div>
      <form action={submit}>
        <input type="hidden" name="versionId" value={versionId} />
        {state.kind === "error" && <p role="alert" className="action-feedback is-error">{state.message}</p>}
        <div className="row">
          <button type="button" className="secondary" disabled={pending} onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button type="submit" disabled={pending}>{pending ? "Starting…" : "Start quiz"}</button>
        </div>
      </form>
    </dialog>
  );
}
