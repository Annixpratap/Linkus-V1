import "dotenv/config";
import { db } from "../src/lib/db";
import { demoQuestions } from "./demo-questions";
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
  for (const [id, name, description] of [
    [
      "ml",
      "Machine Learning",
      "Build a foundation in data, model development and evaluation.",
    ],
    [
      "ai",
      "Artificial Intelligence",
      "Explore intelligent systems, their uses and their limitations.",
    ],
  ])
    await db.domain.upsert({
      where: { id },
      update: {},
      create: { id, name, description },
    });
  for (const [id, domainId, title, description] of [
    [
      "foundations",
      "ml",
      "Foundations",
      "Review supervised and unsupervised learning, labels, regression and classification.",
    ],
    [
      "evaluation",
      "ml",
      "Evaluation",
      "Study train/validation/test splits, overfitting, precision and imbalanced data.",
    ],
    [
      "data",
      "ml",
      "Data preparation",
      "Understand missing values, feature scaling and how to prevent leakage.",
    ],
    [
      "ai-basics",
      "ai",
      "AI fundamentals",
      "Explore search, knowledge representation, machine learning and responsible use.",
    ],
  ])
    await db.syllabusTopic.upsert({
      where: { id },
      update: {},
      create: { id, domainId, title, description },
    });
  await db.assessment.upsert({
    where: { id: "ml-beginner" },
    update: {},
    create: {
      id: "ml-beginner",
      domainId: "ml",
      title: "Machine Learning Essentials",
    },
  });
  await db.assessmentVersion.upsert({
    where: { id: "ml-v1" },
    update: {},
    create: {
      id: "ml-v1",
      assessmentId: "ml-beginner",
      number: 1,
      status: "DRAFT",
      timeLimitMinutes: 20,
      questions: {
        create: demoQuestions.map((q, position) => ({
          id: `q${position + 1}`,
          position,
          text: q.text,
          topic: q.topic,
          options: {
            create: q.options.map((text, i) => ({
              id: `q${position + 1}-o${i}`,
              position: i,
              text,
              correct: i === q.correctIndex,
            })),
          },
        })),
      },
    },
  });
  const version = await db.assessmentVersion.findUniqueOrThrow({
    where: { id: "ml-v1" },
  });
  if (version.status === "DRAFT")
    await db.$transaction(async (tx) => {
      await tx.assessmentVersion.update({
        where: { id: "ml-v1" },
        data: { status: "PUBLISHED", publishedAt: new Date() },
      });
      await tx.auditEvent.create({
        data: {
          actorId: "admin",
          action: "ASSESSMENT_PUBLISHED",
          targetId: "ml-v1",
          detail: "Synthetic demo v1; not validated hiring content",
        },
      });
    });
  console.log(
    "Seed ready: six local demo identities, two organizations, two domains, ten questions.",
  );
}
seed().finally(() => db.$disconnect());
