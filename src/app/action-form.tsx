"use client";

import {
  useActionState,
  useEffect,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/app/actions";

const emptyActionState: ActionState = { kind: "idle", message: "" };

type Action = (
  previousState: ActionState,
  formData: FormData,
) => Promise<ActionState>;

export function ActionForm({
  action,
  children,
  className,
  style,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [state, formAction] = useActionState(action, emptyActionState);
  const formRef = useRef<HTMLFormElement>(null);
  const entries = useRef<Map<string, string[]>>(new Map());

  function rememberValues(event: FormEvent<HTMLFormElement>) {
    const values = new Map<string, string[]>();
    for (const [name, value] of new FormData(event.currentTarget).entries()) {
      if (typeof value !== "string") continue;
      values.set(name, [...(values.get(name) ?? []), value]);
    }
    entries.current = values;
  }

  useEffect(() => {
    if (state.kind !== "error" || !formRef.current) return;
    for (const control of Array.from(formRef.current.elements)) {
      if (!(control instanceof HTMLElement) || !("name" in control)) continue;
      const namedControl = control as
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
      if (!namedControl.name || !entries.current.has(namedControl.name))
        continue;
      const values = entries.current.get(namedControl.name) ?? [];
      if (namedControl instanceof HTMLInputElement) {
        if (namedControl.type === "checkbox" || namedControl.type === "radio") {
          namedControl.checked = values.includes(namedControl.value);
        } else if (namedControl.type !== "hidden") {
          namedControl.value = values[0] ?? "";
        }
      } else if (namedControl instanceof HTMLSelectElement) {
        for (const option of Array.from(namedControl.options)) {
          option.selected = values.includes(option.value);
        }
      } else {
        namedControl.value = values[0] ?? "";
      }
    }
  }, [state.kind, state.message]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className={className}
      style={style}
      onSubmit={rememberValues}
    >
      <ActionFormContents state={state}>{children}</ActionFormContents>
    </form>
  );
}

function ActionFormContents({
  state,
  children,
}: {
  state: ActionState;
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <>
      <fieldset className="action-form-fields" disabled={pending}>
        {children}
      </fieldset>
      {state.message && (
        <p
          className={`action-feedback ${state.kind === "error" ? "is-error" : "is-success"}`}
          role={state.kind === "error" ? "alert" : "status"}
          aria-live={state.kind === "error" ? "assertive" : "polite"}
        >
          {state.message}
        </p>
      )}
    </>
  );
}

export function ActionSubmit({
  children,
  pendingLabel = "Saving…",
  ariaLabel,
  className,
  name,
  value,
  style,
}: {
  children: ReactNode;
  pendingLabel?: string;
  ariaLabel?: string;
  className?: string;
  name?: string;
  value?: string;
  style?: React.CSSProperties;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      aria-label={ariaLabel}
      disabled={pending}
      className={className}
      name={name}
      value={value}
      style={style}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
