import { z } from "zod";
import { comparePrompts } from "./similarity";

type Scenario = {
  question: string;
  probes: [terms: string, question: string, guidance: string][];
};

export const scenarios = new Map<string, Scenario>([
  [
    "data",
    {
      question:
        "A retail model looked accurate offline but fails for new stores. Rows from each store were randomly split. How would you rebuild the experiment?",
      probes: [
        [
          "group grouped stores store split",
          "How would you keep orders from one store on the same side of the split?",
          "Reserve whole stores for evaluation. Check the intersection of store IDs across training and test sets.",
        ],
        [
          "median imputation scaler fit training",
          "Where would you learn missing-value replacements and scaling parameters?",
          "Fit preprocessing only on training stores. Apply those same parameters to held-out stores without refitting.",
        ],
        [
          "region size segment distribution subgroup",
          "Which store segments would you compare before recommending a launch?",
          "Compare errors across store sizes and regions. Include sample counts so a small segment cannot hide behind the average.",
        ],
      ],
    },
  ],
  [
    "ai-safety",
    {
      question:
        "An assistant now answers more questions, but support staff report more invented details. How would you decide whether to release it?",
      probes: [
        [
          "benchmark dataset paired holdout requests",
          "How would you compare both versions on the same requests?",
          "Use one held-out set of typical, ambiguous and unanswerable requests. Keep the evidence and grading rules fixed.",
        ],
        [
          "unsupported claims factual citations fabricated",
          "How would you count unsupported claims separately from refusals?",
          "Check individual claims against supplied evidence. Report unsupported claims and unjustified refusals separately.",
        ],
        [
          "reviewer adjudicate adjudication escalate disagreement",
          "What happens when two reviewers disagree on a high-impact answer?",
          "Have reviewers mark evidence independently and document where they differ. Assign an accountable reviewer to resolve uncertain cases before release.",
        ],
      ],
    },
  ],
  [
    "fe-layout",
    {
      question:
        "A product grid looks fine on desktop. On a narrow screen a long product code pushes the price and buy button off-screen. How would you fix it?",
      probes: [
        [
          "inspect width min-content overflow container",
          "How would you identify which element is wider than its container?",
          "Compare scroll width with available width and inspect the item’s minimum size. Reproduce the issue with an unbroken code.",
        ],
        [
          "wrap break minmax shrink flex grid",
          "How would you let the code wrap while keeping the price readable?",
          "Allow the text column to shrink and wrap long codes. Keep the price visible or move it below the code at narrow widths.",
        ],
        [
          "zoom viewport widths keyboard localization",
          "Which screen widths and text settings would you test after the change?",
          "Try narrow and wide screens, enlarged text and long translated labels. Verify keyboard focus remains visible on the buy button.",
        ],
      ],
    },
  ],
  [
    "be-auth",
    {
      question:
        "A background worker sometimes emails the same receipt twice after a retry. What would you change about delivery?",
      probes: [
        [
          "timeout crash acknowledge acknowledgement retry",
          "What can go wrong between sending a receipt and acknowledging the job?",
          "Trace a worker crash after delivery but before acknowledgement. Explain what information survives when the queue retries.",
        ],
        [
          "idempotent idempotency deduplicate unique key",
          "Which identifier should stay the same across retries of one receipt?",
          "Choose a stable receipt ID and pass it as an idempotency key when supported. A new job ID on each retry cannot identify duplicates.",
        ],
        [
          "provider reconcile reconciliation audit status",
          "How would you reconcile a timeout when the provider may already have sent the receipt?",
          "Record the uncertain state and check provider delivery status before retrying. Explain the limits of duplicate prevention if the provider cannot confirm delivery.",
        ],
      ],
    },
  ],
  [
    "java-core",
    {
      question:
        "A Java order service compares two product codes that look identical, but the comparison sometimes fails. Walk through your diagnosis.",
      probes: [
        [
          "equals identity references objects",
          "What does == compare for two String references, and how does equals differ?",
          "Use two separately constructed strings with identical contents. Compare object identity with value equality.",
        ],
        [
          "null missing optional",
          "How should the service handle a missing product code?",
          "Decide whether missing codes are valid before comparing. A null-safe comparison alone can treat two missing codes as equal.",
        ],
        [
          "whitespace case normalize trim unicode",
          "How would you check whether invisible characters or case differences matter?",
          "Test leading spaces, mixed case and visually similar characters. Normalize only differences the product-code specification allows.",
        ],
      ],
    },
  ],
  [
    "dsa-graphs",
    {
      question:
        "You have a map of direct train connections. Each connection counts as one hop. How would you return a route with the fewest hops?",
      probes: [
        [
          "bfs breadth queue layers",
          "Why does visiting stations in increasing hop count find a shortest route?",
          "Trace the breadth-first queue by distance. With equal edge cost, the first discovery of a station gives its minimum hop count.",
        ],
        [
          "visited cycle discovered enqueue",
          "How would you prevent a circular route from revisiting the same stations?",
          "Mark stations when adding them to the queue. Walk through a three-station cycle to check that each enters only once.",
        ],
        [
          "parent predecessor reconstruct unreachable path",
          "How would you reconstruct the route and report an unreachable destination?",
          "Keep the predecessor on first discovery. Follow those links backward and reverse them, or return an explicit no-route result if the destination was never reached.",
        ],
      ],
    },
  ],
  [
    "devops-cicd",
    {
      question:
        "An update renames a database column while two application versions will run together. How would you release it without breaking either one?",
      probes: [
        [
          "compatible expand additive schema migration",
          "Which schema change can you deploy while the old version still serves traffic?",
          "Add the new column first. Confirm that the old reader and writer continue working before switching any traffic.",
        ],
        [
          "backfill dual writes reconcile parity",
          "How would you copy existing rows without losing concurrent writes?",
          "Account for writes during the copy. Backfill in resumable batches and compare values before switching reads.",
        ],
        [
          "rollback retire remove drop cleanup",
          "When is it safe to remove the old column if a rollback is still possible?",
          "Keep the old column current until old readers and the rollback window are gone. Verify usage before a separate cleanup release.",
        ],
      ],
    },
  ],
  [
    "evaluation",
    {
      question:
        "Only one payment in a thousand is fraudulent. Your model is 99.9% accurate. Would you release it?",
      probes: [
        [
          "baseline majority legitimate fraud fraudulent",
          "Compare with a baseline that approves every payment. How many frauds would it miss?",
          "Check your comparison on 1,000 payments. Approving all of them gives 99.9% accuracy while missing the one fraudulent payment.",
        ],
        [
          "precision recall positives negatives threshold",
          "Which costs more here, a missed fraud or a blocked payment? Explain how that changes your threshold.",
          "Try a cost table for the two errors. Use it to explain which precision and recall trade-off you would accept.",
        ],
        [
          "holdout split validation leakage",
          "How would you test on later payments without leaking future information?",
          "Separate earlier training payments from a later test period. Check that each feature was available when the decision was made.",
        ],
      ],
    },
  ],
  [
    "ai-llm",
    {
      question:
        "A support assistant invents refund rules. How would you improve its answers and check the change?",
      probes: [
        [
          "retrieval source retrieve policy citations grounding documents",
          "How would the assistant find and cite the current refund policy?",
          "Show how a customer could verify one claim against a dated policy section. Explain what changes when that section is updated.",
        ],
        [
          "abstain escalate handoff refusal refuse",
          "What should happen if the policy does not cover the request?",
          "Give an example of an unanswered question and the exact handoff you would offer instead of inventing a refund rule.",
        ],
        [
          "evaluation dataset accuracy benchmark",
          "Describe a set of known cases and a way to count unsupported claims.",
          "Include both covered and uncovered refund cases. Count unsupported claims separately from incorrect refusals.",
        ],
      ],
    },
  ],
  [
    "fe-semantics",
    {
      question:
        "A checkout dialog works with a mouse but keyboard users get stuck. Walk through your fix.",
      probes: [
        [
          "focus tab keyboard trap",
          "Where should focus move on open and after close?",
          "Trace the focus path from the checkout button into the dialog, around its controls and back to the opener.",
        ],
        [
          "dialog label accessible heading aria",
          "How will a screen reader announce the dialog and its purpose?",
          "Describe the accessible name a screen reader should announce. Connect it to a visible heading and verify it with a reader.",
        ],
        [
          "escape close cancel dismiss",
          "Describe a keyboard-only test for leaving the dialog without buying.",
          "Walk through Tab, Shift+Tab and Escape without a pointer. Check that closing the dialog never triggers payment.",
        ],
      ],
    },
  ],
  [
    "be-db",
    {
      question:
        "Two requests try to reserve the last seat at the same time. How do you prevent two confirmed bookings?",
      probes: [
        [
          "unique constraint lock conditional atomic transaction",
          "Which database invariant prevents two winners under concurrency?",
          "State the invariant in one sentence. Then name the database constraint or conditional write that enforces it when both requests overlap.",
        ],
        [
          "retry retries idempotent idempotency duplicate",
          "How would you handle a retry after the response is lost?",
          "Explain how the same booking request can return the original reservation after a lost response without charging the buyer twice.",
        ],
        [
          "race parallel simultaneous test concurrent",
          "Describe a parallel test and the expected final row count.",
          "Start both requests against the same remaining seat. Verify the two responses and inspect the number of confirmed reservations.",
        ],
      ],
    },
  ],
  [
    "java-collections",
    {
      question:
        "A Java service removes duplicate event IDs but must preserve arrival order. Which collection would you use?",
      probes: [
        [
          "linkedhashset insertion ordered",
          "Compare iteration order in HashSet and LinkedHashSet.",
          "Try the sequence C, A, C, B and write down the iteration order your collection must guarantee.",
        ],
        [
          "equals hashcode equality immutable",
          "What makes two event IDs equal, and how does that affect hashing?",
          "Show how two separately created IDs compare. Check that equal IDs have the same hash and that keys stay stable after insertion.",
        ],
        [
          "memory capacity bound retention eviction window",
          "What happens to memory if the stream runs for a year?",
          "Estimate memory per unique ID. State how long duplicates must be detected before proposing an eviction rule.",
        ],
      ],
    },
  ],
  [
    "dsa-complexity",
    {
      question:
        "Find the first repeated ID in a stream. Explain your algorithm and its costs.",
      probes: [
        [
          "hash hashset hashmap lookup",
          "What information would you store as you read each ID?",
          "Trace the IDs 5, 8, 5, 8. Show which values are stored immediately before the first repeat is returned.",
        ],
        [
          "linear constant complexity memory",
          "Give expected time and worst-case extra space for n distinct inputs.",
          "Separate expected lookup cost from total work. Estimate storage when every input is different.",
        ],
        [
          "empty none distinct edge test",
          "What should your function return if no ID repeats?",
          "Specify a missing-result value that cannot be confused with a valid ID. Check both an empty stream and an all-unique stream.",
        ],
      ],
    },
  ],
  [
    "devops-obs",
    {
      question:
        "Checkout latency doubled just after a release. How would you investigate and decide whether to roll back?",
      probes: [
        [
          "percentile p95 p99 latency baseline metrics",
          "Which latency percentile would you compare with the previous release, and why?",
          "Compare the same percentile on the old and new release over equal time windows with similar traffic.",
        ],
        [
          "trace spans logs downstream database bottleneck",
          "How would you isolate a slow dependency using a request trace?",
          "Walk one slow request through its spans. Compare each dependency with a healthy request before attributing the delay.",
        ],
        [
          "rollback revert error budget threshold impact canary",
          "Define a rollback threshold and explain how you would confirm recovery.",
          "Name the customer impact that triggers a rollback and the signal that must recover before declaring the incident resolved.",
        ],
      ],
    },
  ],
]);

const feedback = z
  .object({
    observation: z.string().trim().min(1).max(350),
    next: z.string().trim().min(1).max(350),
  })
  .strict();
export type Feedback = z.infer<typeof feedback>;
export interface Coach {
  respond(
    scenario: Scenario,
    answer: string,
    signal: AbortSignal,
    previous: string[],
  ): Promise<unknown>;
}

function tokens(text: string) {
  return new Set(text.toLowerCase().match(/[a-z0-9]+/g) ?? []);
}

function questionKey(question: string) {
  return question
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export const neutralObservation =
  "Start by describing one decision and the evidence you would use to make it.";

export const clarification = {
  echo: "The reply repeats a question. Describe the first step you would take and why.",
  fragment:
    "Choose one idea and explain how you would apply it to this case. Give a result you could check.",
  conflict:
    "These statements point in opposite directions. Explain which action you would take here and when the alternative would make sense.",
};

// Recognize explicit opposing commitments only. Conditions and objects stay
// part of the comparison so different cases can support different actions.
function oppositeActions(text: string) {
  const actions = new Map<string, boolean>();
  for (const clause of text.split(/[.!?;]+|\b(?:but|and|yet)\b/)) {
    const match = clause
      .trim()
      .match(/^(i|we) (would|will|should|can|do) (not |never )?(.+)$/);
    if (!match) continue;
    const action = [match[1], match[2], questionKey(match[4])].join(" ");
    if (actions.has(action) && actions.get(action) !== !!match[3]) return true;
    actions.set(action, !!match[3]);
  }
  return false;
}

function clarify(scenario: Scenario, text: string, previous: string[]) {
  const prompts = [
    scenario.question,
    ...scenario.probes.map((p) => p[1]),
    ...previous,
  ];
  const key = questionKey(text);
  if (prompts.some((prompt) => key === questionKey(prompt)))
    return clarification.echo;
  const normalized = text
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/\s+/g, " ")
    .replace(/\b(would|should|do)n't\b/g, "$1 not")
    .replace(/\bcan't\b/g, "can not")
    .replace(/\bwon't\b/g, "will not");
  if (oppositeActions(normalized)) return clarification.conflict;
  const vocabulary = tokens(scenario.probes.map((p) => p[0]).join(" "));
  if (
    !key ||
    key
      .split(" ")
      .every(
        (word) =>
          vocabulary.has(word) || ["and", "or", "the", "a"].includes(word),
      )
  )
    return clarification.fragment;
}

// Only select a study prompt. Semantic similarity cannot establish correctness.
export function localCoach(semantic = false): Coach {
  return {
    async respond(scenario, answer, signal, previous) {
      signal.throwIfAborted();
      const scores = semantic
        ? await comparePrompts(
            answer,
            scenario.probes.map((p) => p[1]),
            signal,
          )
        : null;
      const turns = answer.split("\n\n");
      const prior = new Set(previous.map(questionKey));
      const fresh = (prompt: string) => !prior.has(questionKey(prompt));
      const covered = new Set<number>();
      const terms: string[] = [];
      let related = -1;
      for (const [turn, text] of turns.entries()) {
        if (clarify(scenario, text, previous.slice(0, turn))) continue;
        const current = turn === turns.length - 1;
        if (scores?.length === turns.length) {
          // A low-confidence model result is an abstention. Do not override it
          // with incidental keyword overlap or attribute earlier terms to it.
          const match = strongestPrompt(scores[turn]);
          if (match >= 0) {
            if (current && !covered.has(match)) related = match;
            covered.add(match);
          }
          continue;
        }
        const words = tokens(text);
        for (const [index, [example]] of scenario.probes.entries()) {
          const matches = [...tokens(example)].filter((word) =>
            words.has(word),
          );
          if (!matches.length) continue;
          if (current && !covered.has(index)) terms.push(...matches);
          covered.add(index);
        }
      }
      const missing = scenario.probes.find(
        ([, prompt], index) => !covered.has(index) && fresh(prompt),
      );
      const stretch = [
        "Give a counterexample where your approach fails. What would you change and how would you verify the fix?",
        "Compare your approach with a simpler alternative. What would make you switch?",
        "Summarize the decision in two sentences and name one measurable success criterion.",
      ];
      return {
        observation:
          related >= 0
            ? scenario.probes[related][2]
            : terms.length
              ? "Your answer mentions " +
                terms.slice(0, 4).join(", ") +
                ". Make the reasoning explicit with a concrete example."
              : neutralObservation,
        next: missing?.[1] ?? stretch.find(fresh),
      };
    },
  };
}

export function strongestPrompt(scores: number[]) {
  const [first, second] = [...scores].sort((a, b) => b - a);
  return first >= 0.38 && first - second >= 0.05 ? scores.indexOf(first) : -1;
}

export async function coachReply(
  scenario: Scenario,
  answer: string,
  provider: Coach = localCoach(),
  previous: string[] = [],
) {
  const signal = AbortSignal.timeout(4000);
  const hint = clarify(scenario, answer.split("\n\n").at(-1)!, previous);
  if (hint) {
    const asked = new Set(previous.map(questionKey));
    const questions = [
      "Walk through one example. What would you do first, and what would you expect to see?",
      "What evidence would change your decision in this case?",
      "Which alternative would you rule out, and why?",
    ];
    if (!previous.length) questions.unshift(scenario.probes[0][1]);
    return feedback.parse({
      observation: hint,
      next: questions.find((q) => !asked.has(questionKey(q))),
    });
  }
  const output = await Promise.race([
    provider.respond(scenario, answer, signal, previous),
    new Promise<never>((_, reject) =>
      signal.addEventListener(
        "abort",
        () => reject(new Error("Practice timeout")),
        { once: true },
      ),
    ),
  ]);
  const reply = feedback.parse(output);
  if (
    [scenario.question, ...previous].some(
      (prompt) => questionKey(prompt) === questionKey(reply.next),
    )
  ) {
    const fallback = await localCoach().respond(
      scenario,
      answer,
      signal,
      previous,
    );
    return {
      observation: reply.observation,
      next: feedback.parse(fallback).next,
    };
  }
  return reply;
}

// Private practice rating: how many of the scenario's study points the answers
// address by explicit terms. It measures coverage, not correctness, and never
// feeds a leaderboard or an employer view.
export function practiceCoverage(scenario: Scenario, answers: string[], questions: string[]) {
  const covered = new Set<number>();
  for (const [turn, text] of answers.entries()) {
    if (clarify(scenario, text, questions.slice(0, turn))) continue;
    const words = tokens(text);
    for (const [index, [terms]] of scenario.probes.entries())
      if ([...tokens(terms)].some((word) => words.has(word))) covered.add(index);
  }
  return { covered: covered.size, total: scenario.probes.length };
}
