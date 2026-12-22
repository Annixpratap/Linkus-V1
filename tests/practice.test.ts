import { expect, test, vi } from "vitest";
import { modelCoach } from "../src/features/practice/model";
import {
  coachReply,
  clarification,
  scenarios,
  neutralObservation,
  strongestPrompt,
} from "../src/features/practice/coach";

test("offline practice uses history only for coverage and avoids repeated questions", async () => {
  for (const scenario of scenarios.values()) {
    const initial =
      "I would investigate " + scenario.probes[0][0] + " before deciding.";
    const first = await coachReply(scenario, initial);
    const second = await coachReply(
      scenario,
      initial + "\n\nI need more time to compare my options.",
      undefined,
      [first.next],
    );
    expect(second.observation).toBe(neutralObservation);
    const third = await coachReply(
      scenario,
      [initial, initial, initial].join("\n\n"),
      undefined,
      [first.next, second.next],
    );
    expect(third.observation).toBe(neutralObservation);
    expect(new Set([first.next, second.next, third.next]).size).toBe(3);
    expect([first.next, second.next, third.next]).not.toContain(
      scenario.probes[0][1],
    );
  }
  expect(strongestPrompt([0.7, 0.69, 0.1])).toBe(-1);
  expect(strongestPrompt([0.37, 0.1, 0.2])).toBe(-1);
});

test("copied questions and keyword fragments stay outside topic coverage", async () => {
  const respond = vi.fn();
  for (const scenario of scenarios.values()) {
    const [terms, question] = scenario.probes[0];
    const first = await coachReply(
      scenario,
      scenario.question.toUpperCase() + "!",
      { respond },
    );
    expect(first).toEqual({ observation: clarification.echo, next: question });
    const second = await coachReply(
      scenario,
      [scenario.question, question].join("\n\n"),
      { respond },
      [question],
    );
    expect(second.observation).toBe(clarification.echo);
    expect(second.next).not.toBe(question);
    expect((await coachReply(scenario, terms, { respond })).observation).toBe(
      clarification.fragment,
    );
    const third = await coachReply(
      scenario,
      [scenario.question, question, "I would investigate " + terms].join(
        "\n\n",
      ),
      undefined,
      [question, second.next],
    );
    expect(third.observation).toContain("Your answer mentions");
  }
  expect(respond).not.toHaveBeenCalled();
});

test("opposite choices request clarification while conditional alternatives remain valid", async () => {
  const scenario = scenarios.get("devops-obs")!;
  const respond = vi.fn(async () => ({
    observation: "Check the evidence.",
    next: "Which metric?",
  }));
  for (const text of [
    "I would rollback. I wouldn't rollback.",
    "We should revert but we should not revert.",
    "I can deploy. I can’t deploy.",
  ]) {
    expect((await coachReply(scenario, text, { respond })).observation).toBe(
      clarification.conflict,
    );
  }
  expect(respond).not.toHaveBeenCalled();
  for (const text of [
    "I would revert if errors rise. I would not revert if errors fall.",
    "I would deploy to staging. I would not deploy to production.",
    "If errors rise, I would revert. If errors fall, I would not revert.",
  ]) {
    expect((await coachReply(scenario, text, { respond })).observation).toBe(
      "Check the evidence.",
    );
  }
});

test("a repeated provider question is replaced locally without another provider request", async () => {
  const scenario = scenarios.get("evaluation")!;
  const prior = scenario.probes[1][1];
  const respond = vi.fn(async () => ({
    observation: "Consider the trade-off.",
    next: prior.toUpperCase() + "!",
  }));
  const result = await coachReply(
    scenario,
    "A baseline for all payments",
    { respond },
    [prior],
  );
  expect(result.next).toBe(scenario.probes[2][1]);
  expect(respond).toHaveBeenCalledTimes(1);
});

test("private coaching probes missing evidence and rejects provider scores", async () => {
  const scenario = scenarios.get("evaluation")!;
  const answer = "My baseline predicts every payment is legitimate.";
  expect((await coachReply(scenario, answer)).next).toContain("threshold");
  const first = await coachReply(scenario, answer);
  expect(
    (await coachReply(scenario, answer, undefined, [first.next])).next,
  ).toContain("later payments");
  expect(
    (await coachReply(scenarios.get("devops-obs")!, "Look at p95 metrics."))
      .next,
  ).toContain("trace");
  await expect(
    coachReply(scenario, answer, {
      respond: async () => ({ observation: "OK", next: "Next", score: 100 }),
    }),
  ).rejects.toThrow();
});

test("loopback adapter bounds and validates synthetic provider responses", async () => {
  const valid = {
    observation: "Explain your baseline.",
    next: "What would you compare?",
  };
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        choices: [{ message: { content: JSON.stringify(valid) } }],
      }),
    )
    .mockResolvedValueOnce(new Response("x".repeat(17000)));
  vi.stubEnv("LINKUS_PRACTICE_MODEL", "fixture");
  vi.stubGlobal("fetch", fetchMock);
  try {
    const run = () =>
      coachReply(
        scenarios.get("evaluation")!,
        "Synthetic answer",
        modelCoach(),
      );
    expect(await run()).toEqual(valid);
    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://127.0.0.1:8080/v1/chat/completions",
    );
    await expect(run()).rejects.toThrow("Oversized output");
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
