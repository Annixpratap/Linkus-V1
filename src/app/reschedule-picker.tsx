"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { ActionForm, ActionSubmit } from "./action-form";
import { rescheduleInterview } from "./actions";
import styles from "./professional/sessions.module.css";

export type SlotChoice = { id: string; label: string };

// The picker needs JavaScript. Keep its trigger disabled during initial HTML
// rendering so an early click cannot silently disappear.
const subscribe = () => () => {};
const interactive = () => true;
const server = () => false;

export default function ReschedulePicker({
  sessionId,
  choices,
}: {
  sessionId: string;
  choices: SlotChoice[];
}) {
  const [open, setOpen] = useState(false);
  const ready = useSyncExternalStore(subscribe, interactive, server);
  const panel = useId();
  return (
    <div className={styles.picker}>
      <button
        type="button"
        className="secondary"
        disabled={!ready}
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen(!open)}
      >
        {open ? "Hide available times" : "Change interview time"}
      </button>
      <div id={panel} hidden={!open}>
        {open && (
          <ActionForm action={rescheduleInterview}>
            <input name="sessionId" type="hidden" value={sessionId} />
            <label>
              New time
              <select name="availabilityId" required defaultValue="">
                <option disabled value="">Choose an open time</option>
                {choices.map((slot) => (
                  <option key={slot.id} value={slot.id}>{slot.label}</option>
                ))}
              </select>
            </label>
            <ActionSubmit pendingLabel="Rescheduling…">Reschedule</ActionSubmit>
          </ActionForm>
        )}
      </div>
    </div>
  );
}
