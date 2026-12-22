import {
  coachReply,
  clarification,
  localCoach,
  neutralObservation,
  scenarios,
  strongestPrompt,
} from "../src/features/practice/coach";
import { comparePrompts } from "../src/features/practice/similarity";

const cases: [string, number, string][] = [
  [
    "data",
    0,
    "I would assign every order from the same store to one side of the split so the store never appears in both sets.",
  ],
  [
    "ai-safety",
    1,
    "I would measure unsupported claims and track refusals as a separate rate.",
  ],
  [
    "fe-layout",
    2,
    "I would test narrow viewport widths and increase text size to simulate zoom.",
  ],
  [
    "be-auth",
    1,
    "Each retry of the same receipt should use one stable identifier as its idempotency key.",
  ],
  [
    "java-core",
    0,
    "String references can point to different objects even when equals says the contents match.",
  ],
  [
    "dsa-graphs",
    2,
    "Follow predecessor links backwards to reconstruct the route and return no route when the destination is unreachable.",
  ],
  [
    "devops-cicd",
    2,
    "Remove the old column only when rolling back to the old application is no longer possible.",
  ],
  [
    "evaluation",
    0,
    "I would compare with a system that lets every purchase go through, which achieves the same success rate.",
  ],
  [
    "ai-llm",
    0,
    "I would back each answer with a reference to the current refund terms.",
  ],
  [
    "fe-semantics",
    1,
    "The screen reader needs to announce a meaningful title when the popup appears.",
  ],
  [
    "be-db",
    1,
    "If the response goes missing the caller may send the same request again.",
  ],
  [
    "java-collections",
    2,
    "A year of events could eventually consume the entire heap.",
  ],
  [
    "dsa-complexity",
    2,
    "If all identifiers are different, I would report that there was no repetition.",
  ],
  [
    "devops-obs",
    1,
    "I'd follow an individual request through each service to see where it slows down.",
  ],
  ["evaluation", -1, "I have a busy afternoon and will go home after lunch."],
];
let matched = 0;
for (const [topic, expected, answer] of cases) {
  const scenario = scenarios.get(topic)!;
  const start = performance.now();
  const scores = await comparePrompts(
    answer,
    scenario.probes.map((p) => p[1]),
    AbortSignal.timeout(4000),
  );
  if (!scores)
    throw Error("Local model unavailable. Run practice:setup first.");
  const actual = strongestPrompt(scores[0]);
  if (actual === expected) matched++;
  console.log(topic, {
    expected,
    actual,
    scores,
    ms: Math.round(performance.now() - start),
  });
}
console.log("Synthetic prompt matches", matched, "of", cases.length);
if (matched !== cases.length) process.exitCode = 1;

// Exercise the coach's actual turn selection in addition to raw retrieval.
const vague = "I need more time to compare my options.";
const unrelated = "I will order a set of chairs and return home after lunch.";
let passed = 0;
let total = 0;
for (const [topic, expected, initial] of cases) {
  if (expected < 0) continue;
  const scenario = scenarios.get(topic)!;
  const questions: string[] = [];
  const coach = localCoach(true);
  const turns: string[] = [];
  for (const [kind, text] of [
    ["paraphrase", initial],
    ["vague", vague],
    ["unrelated", unrelated],
  ]) {
    turns.push(text);
    const reply = await coachReply(
      scenario,
      turns.join("\n\n"),
      coach,
      questions,
    );
    const expectedTip =
      kind === "paraphrase" ? scenario.probes[expected][2] : neutralObservation;
    const fresh =
      !questions.includes(reply.next) &&
      reply.next !== scenario.probes[expected][1];
    total++;
    if (reply.observation === expectedTip && fresh) passed++;
    else
      console.error(topic, kind, {
        observationMatches: reply.observation === expectedTip,
        fresh,
      });
    questions.push(reply.next);
  }
}
console.log("Synthetic conversation turns", passed, "of", total);
if (passed !== total) process.exitCode = 1;

const choices: Record<string, string> = {
  data: "group orders by store",
  evaluation: "compare against a majority baseline",
  "ai-safety": "use a fixed benchmark",
  "ai-llm": "retrieve current policy documents",
  "fe-layout": "inspect the container width",
  "fe-semantics": "trap focus in the dialog",
  "be-auth": "retry after a timeout",
  "be-db": "use a unique constraint",
  "java-core": "compare strings with equals",
  "java-collections": "preserve insertion order",
  "dsa-graphs": "use a queue for BFS",
  "dsa-complexity": "use a hash set",
  "devops-cicd": "run an additive schema migration",
  "devops-obs": "inspect p95 latency",
};
let clarified = 0;
for (const [topic, scenario] of scenarios) {
  const action = choices[topic];
  if (!action) throw Error("Missing synthetic choice for " + topic);
  const [terms, prompt] = scenario.probes[0];
  for (const [text, expected] of [
    [scenario.question, clarification.echo],
    [prompt, clarification.echo],
    [terms, clarification.fragment],
    [`I would ${action}. I would not ${action}.`, clarification.conflict],
  ]) {
    const result = await coachReply(scenario, text, localCoach(true));
    if (result.observation === expected && result.next === prompt) clarified++;
    else console.error(topic, "clarification mismatch");
  }
}
console.log(
  "Synthetic clarification checks",
  clarified,
  "of",
  scenarios.size * 4,
);
if (clarified !== scenarios.size * 4) process.exitCode = 1;
