/** Pure recording policy. Persistence, participant authorization and provider calls
 * must be performed by the service/worker under a session lock. */
export type RecordingState = {
  generation: number;
  candidateConsent: boolean;
  interviewerConsent: boolean;
  phase: "IDLE" | "STARTING" | "RECORDING" | "STOPPING" | "STOPPED";
};

export type RecordingEvent =
  | {
      type: "CONSENT";
      participant: "candidate" | "interviewer";
      accepted: boolean;
    }
  | { type: "START"; configured: boolean; sessionInProgress: boolean }
  | { type: "STARTED"; generation: number }
  | { type: "STOP" }
  | { type: "STOPPED"; generation: number }
  | { type: "INVALIDATE_PARTICIPANTS" };

export type RecordingCommand = { type: "START" | "STOP"; generation: number };

export function initialRecordingState(): RecordingState {
  return {
    generation: 0,
    candidateConsent: false,
    interviewerConsent: false,
    phase: "IDLE",
  };
}

export function recordingTransition(
  current: RecordingState,
  event: RecordingEvent,
): { state: RecordingState; commands: RecordingCommand[] } {
  const state = { ...current };
  const commands: RecordingCommand[] = [];
  const stop = () => {
    if (state.phase === "STARTING" || state.phase === "RECORDING") {
      state.phase = "STOPPING";
      commands.push({ type: "STOP", generation: state.generation });
    } else if (state.phase === "IDLE") state.phase = "STOPPED";
  };

  switch (event.type) {
    case "CONSENT":
      if (event.participant === "candidate")
        state.candidateConsent = event.accepted;
      else state.interviewerConsent = event.accepted;
      if (!event.accepted) stop();
      break;
    case "START":
      if (
        !event.configured ||
        !event.sessionInProgress ||
        !state.candidateConsent ||
        !state.interviewerConsent
      )
        throw new Error(
          "Recording requires configuration, an active interview and both consents.",
        );
      if (state.phase === "IDLE") {
        state.generation += 1;
        state.phase = "STARTING";
        commands.push({ type: "START", generation: state.generation });
      } else if (state.phase !== "STARTING" && state.phase !== "RECORDING") {
        throw new Error("Stopped capture cannot restart automatically.");
      }
      break;
    case "STARTED":
      if (
        event.generation !== state.generation ||
        state.phase === "STOPPING" ||
        state.phase === "STOPPED" ||
        !state.candidateConsent ||
        !state.interviewerConsent
      ) {
        commands.push({ type: "STOP", generation: event.generation });
      } else if (state.phase === "STARTING") state.phase = "RECORDING";
      else if (state.phase !== "RECORDING")
        commands.push({ type: "STOP", generation: event.generation });
      break;
    case "STOP":
      stop();
      break;
    case "STOPPED":
      if (event.generation === state.generation && state.phase !== "IDLE")
        state.phase = "STOPPED";
      break;
    case "INVALIDATE_PARTICIPANTS":
      state.candidateConsent = false;
      state.interviewerConsent = false;
      stop();
      break;
  }
  return { state, commands };
}
