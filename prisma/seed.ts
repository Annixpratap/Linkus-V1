import "dotenv/config";
import { appliedQuizzes } from "./applied-questions";
import { db } from "../src/lib/db";
import { projectRubric } from "../src/features/interviews/project-rubric";
import {
  aiQuestions,
  backendQuestions,
  demoQuestions,
  devopsQuestions,
  dsaQuestions,
  frontendQuestions,
  javaQuestions,
  type SeedQuestion,
} from "./demo-questions";

type SeedCatalogEntry = {
  domain: { id: string; name: string; description: string };
  topics: { id: string; title: string; description: string }[];
  assessment: {
    id: string;
    title: string;
    level: string;
    versionId: string;
    timeLimitMinutes: number;
    questionPrefix: string;
    questions: SeedQuestion[];
  };
};

const catalogEntries: SeedCatalogEntry[] = [
  {
    domain: {
      id: "ml",
      name: "Machine Learning",
      description:
        "Build a foundation in data, model development and evaluation.",
    },
    topics: [
      {
        id: "foundations",
        title: "Foundations",
        description:
          "Review supervised and unsupervised learning, labels, regression and classification.",
      },
      {
        id: "evaluation",
        title: "Evaluation",
        description:
          "Study train/validation/test splits, overfitting, precision and imbalanced data.",
      },
      {
        id: "data",
        title: "Data preparation",
        description:
          "Understand missing values, feature scaling and how to prevent leakage.",
      },
    ],
    assessment: {
      id: "ml-beginner",
      title: "Machine Learning Essentials",
      level: "Beginner",
      versionId: "ml-v1",
      timeLimitMinutes: 20,
      questionPrefix: "",
      questions: demoQuestions,
    },
  },
  {
    domain: {
      id: "ai",
      name: "Artificial Intelligence",
      description:
        "Explore intelligent systems, search, LLM workflows, evaluation and responsible use.",
    },
    topics: [
      {
        id: "ai-basics",
        title: "AI fundamentals",
        description:
          "Explore search, knowledge representation, machine learning and responsible use.",
      },
      {
        id: "ai-llm",
        title: "LLM & prompt systems",
        description:
          "Understand retrieval grounding, schema validation, sampling and prompt injection risks.",
      },
      {
        id: "ai-safety",
        title: "Evaluation & safety",
        description:
          "Measure regressions systematically and keep accountable human review in high-stakes workflows.",
      },
    ],
    assessment: {
      id: "ai-beginner",
      title: "AI Systems & Evaluation",
      level: "Beginner",
      versionId: "ai-v1",
      timeLimitMinutes: 20,
      questionPrefix: "ai-",
      questions: aiQuestions,
    },
  },
  {
    domain: {
      id: "frontend",
      name: "Frontend Engineering",
      description:
        "Semantic HTML, accessible interfaces, modern CSS layout, TypeScript and React architecture.",
    },
    topics: [
      {
        id: "fe-semantics",
        title: "Semantics & Accessibility",
        description:
          "Use native interactive controls, explicit form labels, keyboard navigation and ARIA only where needed.",
      },
      {
        id: "fe-layout",
        title: "CSS & Layout",
        description:
          "Coordinate responsive Grid and Flexbox tracks, overflow rules and predictable spacing.",
      },
      {
        id: "fe-react",
        title: "JavaScript, TypeScript & React",
        description:
          "Apply strict type narrowing, async error handling, stable keys and Server/Client Component boundaries.",
      },
      {
        id: "fe-security",
        title: "Web Performance & Security",
        description:
          "Prevent XSS, minimize Cumulative Layout Shift and ship lean client bundles.",
      },
    ],
    assessment: {
      id: "frontend-core",
      title: "Frontend Engineering Core",
      level: "Intermediate",
      versionId: "fe-v1",
      timeLimitMinutes: 20,
      questionPrefix: "fe-",
      questions: frontendQuestions,
    },
  },
  {
    domain: {
      id: "backend",
      name: "Backend Engineering",
      description:
        "API design, PostgreSQL transactions, server-side authorization, caching and observability.",
    },
    topics: [
      {
        id: "be-http",
        title: "HTTP & API Design",
        description:
          "Design idempotent endpoints, accurate status codes and strict input validation.",
      },
      {
        id: "be-db",
        title: "Databases & Transactions",
        description:
          "Prevent N+1 queries, enforce constraints in SQL and serialize concurrent updates with row locks.",
      },
      {
        id: "be-auth",
        title: "Auth, Caching & Queues",
        description:
          "Verify permissions server-side, scope caches per tenant and isolate background jobs safely.",
      },
    ],
    assessment: {
      id: "backend-core",
      title: "Backend Systems & APIs",
      level: "Intermediate",
      versionId: "be-v1",
      timeLimitMinutes: 20,
      questionPrefix: "be-",
      questions: backendQuestions,
    },
  },
  {
    domain: {
      id: "java",
      name: "Java Development",
      description:
        "Core JVM semantics, OOP and generics, Collections, concurrency and Spring persistence.",
    },
    topics: [
      {
        id: "java-core",
        title: "Core Java & JVM",
        description:
          "Understand String immutability, equals/hashCode contracts and memory semantics.",
      },
      {
        id: "java-collections",
        title: "Generics, Collections & Streams",
        description:
          "Choose optimal collections, design type-safe generic APIs and write lazy Stream pipelines.",
      },
      {
        id: "java-spring",
        title: "Concurrency & Spring Boot",
        description:
          "Use ConcurrentHashMap, memory visibility, constructor injection and transactional boundaries.",
      },
    ],
    assessment: {
      id: "java-core",
      title: "Java Developer Core",
      level: "Intermediate",
      versionId: "java-v1",
      timeLimitMinutes: 20,
      questionPrefix: "java-",
      questions: javaQuestions,
    },
  },
  {
    domain: {
      id: "dsa",
      name: "Data Structures & Algorithms",
      description:
        "Asymptotic analysis, hashing, sliding windows, trees, graphs and dynamic programming.",
    },
    topics: [
      {
        id: "dsa-complexity",
        title: "Complexity, Arrays & Hashing",
        description:
          "Analyze time/space trade-offs and apply two pointers, sliding windows and hash sets.",
      },
      {
        id: "dsa-graphs",
        title: "Stacks, Heaps, Trees & Graphs",
        description:
          "Use LIFO stacks, priority queues, BST traversals and BFS/DFS graph exploration.",
      },
      {
        id: "dsa-dp",
        title: "Sorting & Dynamic Programming",
        description:
          "Identify overlapping subproblems, optimal substructure and worst-case sorting guarantees.",
      },
    ],
    assessment: {
      id: "dsa-core",
      title: "DSA Problem Solving",
      level: "Intermediate",
      versionId: "dsa-v1",
      timeLimitMinutes: 25,
      questionPrefix: "dsa-",
      questions: dsaQuestions,
    },
  },
  {
    domain: {
      id: "devops",
      name: "Cloud & DevOps",
      description:
        "Container security, CI/CD release safety, cloud networking and production observability.",
    },
    topics: [
      {
        id: "devops-containers",
        title: "Containers & Linux",
        description:
          "Build minimal multi-stage images, enforce non-root execution and inject secrets safely.",
      },
      {
        id: "devops-cicd",
        title: "CI/CD & Cloud Networking",
        description:
          "Lock dependencies, run migrations as release steps and isolate databases in private subnets.",
      },
      {
        id: "devops-obs",
        title: "Observability & Reliability",
        description:
          "Track tail latency (p95), readiness probes and blameless incident reviews.",
      },
    ],
    assessment: {
      id: "devops-core",
      title: "Cloud & DevOps Foundations",
      level: "Beginner",
      versionId: "devops-v1",
      timeLimitMinutes: 20,
      questionPrefix: "devops-",
      questions: devopsQuestions,
    },
  },
];

async function seed() {
  if (process.env.NODE_ENV === "production" || process.env.DEMO_AUTH !== "true")
    throw new Error("Demo seed requires non-production and DEMO_AUTH=true");

  const accounts = [
    ["candidate", "candidate@demo.local", "Maya Chen", "CANDIDATE"],
    ["other", "other@demo.local", "Noah Patel", "CANDIDATE"],
    ["professional", "professional@demo.local", "Alex Morgan", "CANDIDATE"],
    ["admin", "admin@demo.local", "Sam Rivera", "ADMIN"],
    [
      "northstar-user",
      "employer@northstar.local",
      "Northstar recruiter",
      "EMPLOYER",
    ],
    ["orbit-user", "employer@orbit.local", "Orbit recruiter", "EMPLOYER"],
  ];

  for (const [id, email, name, role] of accounts) {
    await db.user.upsert({
      where: { id },
      update: {},
      create: {
        id,
        email,
        name,
        roles: { create: { role } },
        ...(role === "CANDIDATE"
          ? { profile: { create: { displayName: name } } }
          : {}),
      },
    });
  }

  // Demo accounts start each seed with a fresh practice budget and history so
  // repeated local runs on one day stay reproducible. Synthetic accounts only.
  const demoIds = accounts.map(([id]) => id);
  await db.practiceBudget.deleteMany({ where: { userId: { in: demoIds } } });
  await db.practiceSession.deleteMany({ where: { userId: { in: demoIds } } });

  for (const [id, name] of [
    ["northstar", "Northstar Labs"],
    ["orbit", "Orbit Systems"],
  ]) {
    await db.organization.upsert({
      where: { id },
      update: {},
      create: { id, name },
    });
    await db.organizationMembership.upsert({
      where: {
        userId_organizationId: { userId: `${id}-user`, organizationId: id },
      },
      update: {},
      create: { userId: `${id}-user`, organizationId: id },
    });
  }

  let quizCount = 0;
  let questionCount = 0;
  for (const entry of catalogEntries) {
    await db.domain.upsert({
      where: { id: entry.domain.id },
      update: {},
      create: entry.domain,
    });

    for (const topic of entry.topics) {
      await db.syllabusTopic.upsert({
        where: { id: topic.id },
        update: {},
        create: {
          id: topic.id,
          domainId: entry.domain.id,
          title: topic.title,
          description: topic.description,
        },
      });
    }

    const applied = appliedQuizzes[entry.domain.id];
    const id = entry.domain.id + "-applied";
    const assessments = [
      entry.assessment,
      {
        ...applied,
        id,
        level: "Intermediate",
        versionId: id + "-v1",
        questionPrefix: id + "-",
        timeLimitMinutes: entry.assessment.timeLimitMinutes,
      },
    ];
    for (const assessment of assessments) {
      await seedAssessment(entry.domain.id, assessment);
      quizCount++;
      questionCount += assessment.questions.length;
    }
  }
  console.log(
    `Seed ready: six local demo identities, two organizations, ${catalogEntries.length} engineering domains, ${quizCount} quizzes, ${questionCount} questions.`,
  );
}

async function seedAssessment(
  domainId: string,
  assessment: SeedCatalogEntry["assessment"],
) {
  await db.$transaction(async (tx) => {
    await tx.assessment.upsert({
      where: { id: assessment.id },
      update: {},
      create: {
        id: assessment.id,
        domainId,
        title: assessment.title,
        level: assessment.level,
      },
    });

    const prefix = assessment.questionPrefix;
    await tx.assessmentVersion.upsert({
      where: { id: assessment.versionId },
      update: {},
      create: {
        id: assessment.versionId,
        assessmentId: assessment.id,
        number: 1,
        status: "DRAFT",
        timeLimitMinutes: assessment.timeLimitMinutes,
        questions: {
          create: assessment.questions.map((q, position) => ({
            id: `${prefix}q${position + 1}`,
            position,
            text: q.text,
            topic: q.topic,
            options: {
              create: q.options.map((text, i) => ({
                id: `${prefix}q${position + 1}-o${i}`,
                position: i,
                text,
                correct: i === q.correctIndex,
              })),
            },
          })),
        },
      },
    });

    const version = await tx.assessmentVersion.findUniqueOrThrow({
      where: { id: assessment.versionId },
    });
    if (version.status === "DRAFT") {
      await tx.assessmentVersion.update({
        where: { id: assessment.versionId },
        data: { status: "PUBLISHED", publishedAt: new Date() },
      });
      await tx.auditEvent.create({
        data: {
          actorId: "admin",
          action: "ASSESSMENT_PUBLISHED",
          targetId: assessment.versionId,
          detail: `Synthetic demo ${assessment.versionId}; not validated hiring content`,
        },
      });
    }
  });
}

// Illustrative leaderboard for the demo recruiter: three synthetic candidates
// listed with Northstar after a published project interview. Uses dedicated
// accounts so test fixtures for Maya, Noah and Alex are unaffected.
async function seedDemoListings() {
  const rubricId = "demo-project-rubric";
  const versionId = "demo-project-rubric-v1";
  if (!(await db.interviewRubric.findUnique({ where: { id: rubricId } }))) {
    await db.interviewRubric.create({ data: { id: rubricId, domainId: "ml", title: "Demo project interview", createdById: "admin" } });
    await db.interviewRubricVersion.create({ data: { id: versionId, rubricId, number: 1 } });
    for (const [i, c] of projectRubric.entries())
      await db.interviewRubricCriterion.create({ data: {
        id: `${versionId}-c${i + 1}`, versionId, position: i + 1, title: c.title, weight: c.weight,
        description: c.description, anchor0: c.anchors[0], anchor1: c.anchors[1], anchor2: c.anchors[2],
        anchor3: c.anchors[3], anchor4: c.anchors[4] } });
    await db.interviewRubricVersion.update({ where: { id: versionId }, data: { status: "PUBLISHED", publishedAt: new Date("2026-11-01T00:00:00Z") } });
  }
  const people: [string, string, string, string, number[], string[]][] = [
    ["demo-priya", "Priya Raman", "ML engineer · Demand forecasting",
      "Built a weekly demand forecast for a fictional grocery chain. I owned the evaluation: replaced a random split with a time-based backtest and added per-region error reports.",
      [4, 4, 3, 3], [
        "Interviewer: Which part of the forecasting work was yours?",
        "Candidate: The evaluation. The first model used a random split, so it saw future weeks during training. I rebuilt it as a rolling backtest by week.",
        "Interviewer: What changed when you did that?",
        "Candidate: Error went up by about a third, which was the honest number. Then I broke error down by region and found two small regions where we were much worse.",
        "Interviewer: How did you keep that from regressing?",
        "Candidate: I added a test that fails if any training row is later than the first test week, and a report that shows error per region with the row count next to it."]],
    ["demo-jordan", "Jordan Lee", "Data scientist · Search relevance",
      "Improved ranking for a fictional recipe search. I designed the offline relevance labels and an A/B guardrail on zero-result searches.",
      [3, 4, 3, 2], []],
    ["demo-sofia", "Sofia Alvarez", "ML engineer · Model monitoring",
      "Set up drift monitoring for a fictional fraud model, with alerts tied to a rollback threshold.",
      [3, 3, 3, 2], []],
  ];
  for (const [index, [id, name, headline, project, ratings, transcript]] of people.entries()) {
    if (await db.user.findUnique({ where: { id } })) continue;
    await db.user.create({ data: { id, email: `${id}@demo.local`, name, roles: { create: { role: "CANDIDATE" } },
      profile: { create: { displayName: name, headline } } } });
    const startsAt = new Date(Date.UTC(2026, 10, 3 + index, 9));
    const sessionId = `${id}-session`;
    await db.interviewSession.create({ data: { id: sessionId, candidateId: id, interviewerId: "professional", domainId: "ml",
      startsAt, endsAt: new Date(startsAt.getTime() + 3_600_000), status: "COMPLETED" } });
    const score = projectRubric.reduce((sum, c, i) => sum + (c.weight * ratings[i]) / 4, 0);
    const evaluationId = `${id}-evaluation`;
    const submittedAt = new Date(startsAt.getTime() + 86_400_000);
    await db.interviewEvaluation.create({ data: { id: evaluationId, sessionId, rubricVersionId: versionId, evaluatorId: "professional" } });
    for (const [i, rating] of ratings.entries())
      await db.interviewEvaluationRating.create({ data: { evaluationId, rubricVersionId: versionId, criterionId: `${versionId}-c${i + 1}`, rating } });
    await db.interviewEvaluation.update({ where: { id: evaluationId }, data: { status: "SUBMITTED", score, submittedAt } });
    await db.interviewEvaluation.update({ where: { id: evaluationId }, data: { status: "PUBLISHED", publishedAt: new Date(submittedAt.getTime() + 3_600_000) } });
    await db.interviewEvaluationShare.create({ data: { id: `${id}-northstar`, evaluationId, organizationId: "northstar",
      candidateId: id, grantedById: id, displayName: name, listedAt: new Date(submittedAt.getTime() + 7_200_000),
      listingHeadline: headline, listingProject: project,
      listingTranscript: transcript.length ? transcript.map((line) => {
        const [speaker, ...rest] = line.split(": ");
        return { speaker, text: rest.join(": ") };
      }) : undefined } });
  }
}

seed()
  .then(seedDemoListings)
  .finally(() => db.$disconnect());
