import { describe, expect, it } from "vitest";
import {
  initialRecordingState,
  recordingTransition,
} from "../src/features/interviews/recording-policy";

function consenting() {
  const first = recordingTransition(initialRecordingState(), {
    type: "CONSENT",
    participant: "candidate",
    accepted: true,
  }).state;
  return recordingTransition(first, {
    type: "CONSENT",
    participant: "interviewer",
    accepted: true,
  }).state;
}

describe("recording consent lifecycle", () => {
  it("requires both consents, configuration and an active session", () => {
    for (const state of [initialRecordingState(), consenting()]) {
      expect(() =>
        recordingTransition(state, {
          type: "START",
          configured: false,
          sessionInProgress: true,
        }),
      ).toThrow();
      expect(() =>
        recordingTransition(state, {
          type: "START",
          configured: true,
          sessionInProgress: false,
        }),
      ).toThrow();
    }
    expect(() =>
      recordingTransition(initialRecordingState(), {
        type: "START",
        configured: true,
        sessionInProgress: true,
      }),
    ).toThrow();
  });

  it("starts once and compensates for provider admission after withdrawal", () => {
    const started = recordingTransition(consenting(), {
      type: "START",
      configured: true,
      sessionInProgress: true,
    });
    expect(started.commands).toEqual([{ type: "START", generation: 1 }]);
    expect(
      recordingTransition(started.state, {
        type: "START",
        configured: true,
        sessionInProgress: true,
      }).commands,
    ).toEqual([]);
    const withdrawn = recordingTransition(started.state, {
      type: "CONSENT",
      participant: "candidate",
      accepted: false,
    });
    expect(withdrawn.state.phase).toBe("STOPPING");
    expect(
      recordingTransition(withdrawn.state, { type: "STARTED", generation: 1 })
        .commands,
    ).toEqual([{ type: "STOP", generation: 1 }]);
  });

  it("stops on reassignment and cannot resume merely by granting consent again", () => {
    const starting = recordingTransition(consenting(), {
      type: "START",
      configured: true,
      sessionInProgress: true,
    }).state;
    const active = recordingTransition(starting, {
      type: "STARTED",
      generation: 1,
    }).state;
    const invalidated = recordingTransition(active, {
      type: "INVALIDATE_PARTICIPANTS",
    });
    expect(invalidated.state).toMatchObject({
      phase: "STOPPING",
      candidateConsent: false,
      interviewerConsent: false,
    });
    expect(invalidated.commands).toEqual([{ type: "STOP", generation: 1 }]);
    const stopped = recordingTransition(invalidated.state, {
      type: "STOPPED",
      generation: 1,
    }).state;
    expect(() =>
      recordingTransition(
        { ...stopped, candidateConsent: true, interviewerConsent: true },
        { type: "START", configured: true, sessionInProgress: true },
      ),
    ).toThrow();
  });

  it("does not let an unrelated provider stop terminate the current job", () => {
    const state = recordingTransition(consenting(), {
      type: "START",
      configured: true,
      sessionInProgress: true,
    }).state;
    expect(
      recordingTransition(state, { type: "STOPPED", generation: 9 }).state,
    ).toEqual(state);
    expect(
      recordingTransition(state, { type: "STARTED", generation: 9 }).commands,
    ).toEqual([{ type: "STOP", generation: 9 }]);
  });
});
