export const projectRubric = [
  {
    title: "Ownership",
    weight: 25,
    description:
      "Which part did you build, and how did your work fit into the team’s work?",
    anchors: [
      "Cannot identify a contribution after follow-up",
      "Names a task without explaining it",
      "Describes a specific change they made",
      "Traces their change through the system",
      "Demonstrates the change, its boundaries and how they resolved a dependency",
    ],
  },
  {
    title: "Technical decisions",
    weight: 35,
    description:
      "Walk through one design decision. What alternative did you consider?",
    anchors: [
      "Cannot describe the design",
      "Names a tool without explaining why",
      "Explains a workable design",
      "Compares alternatives against a constraint",
      "Uses measurements or a concrete failure to justify a trade-off and its limits",
    ],
  },
  {
    title: "Testing and reliability",
    weight: 25,
    description:
      "Show how you checked the result. What failure did you plan for?",
    anchors: [
      "Cannot describe a check",
      "Describes only an informal check",
      "Explains a repeatable happy-path test",
      "Demonstrates a failure case and a fix",
      "Shows how tests catch regressions and identifies remaining risks",
    ],
  },
  {
    title: "Impact and reflection",
    weight: 15,
    description: "What changed, how do you know, and what would you improve?",
    anchors: [
      "Cannot identify an outcome",
      "States an outcome without support",
      "Shows an observable result",
      "Compares the result to a baseline",
      "Explains the evidence, its limits and a concrete next experiment",
    ],
  },
] as const;
