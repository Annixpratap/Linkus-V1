import { test, expect } from "@playwright/test";
import { db } from "../../src/lib/db";
import {
  createInterviewRubric,
  publishInterviewRubric,
} from "../../src/features/interviews/rubrics";
import {
  createCalibrationCase,
  submitCalibrationReview,
} from "../../src/features/interviews/review";
import { projectRubric } from "../../src/features/interviews/project-rubric";

test("admin compares reviewer agreement by criterion", async ({
  page,
}, info) => {
  if (new URL(process.env.DATABASE_URL!).pathname !== "/linkus_e2e")
    throw Error("Expected isolated browser database");
  const title = "Pipeline ownership " + Date.now();
  const { versionId } = await createInterviewRubric(
    "admin",
    "ml",
    title,
    projectRubric,
  );
  await publishInterviewRubric("admin", versionId);
  const criteria = await db.interviewRubricCriterion.findMany({
    where: { versionId },
    orderBy: { position: "asc" },
  });
  const example = await createCalibrationCase(
    "admin",
    versionId,
    title,
    "A contributor presented a synthetic pipeline and validation checks.",
  );
  for (const rating of [1, 3, 3]) {
    const reviewer = await db.user.create({
      data: {
        name: "Synthetic reviewer",
        email: crypto.randomUUID() + "@example.test",
        applications: {
          create: {
            domainId: "ml",
            years: 4,
            status: "APPROVED",
            profileUrl: "https://example.test",
            references: "Synthetic",
          },
        },
      },
    });
    await submitCalibrationReview(
      reviewer.id,
      example.id,
      criteria.map(({ id }, i) => ({
        criterionId: id,
        rating: i ? 3 : rating,
      })),
    );
  }
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Continue as Sam", exact: true })
    .click();
  const report = page
    .getByRole("region", { name: "Reviewer calibration" })
    .locator("article")
    .filter({ hasText: title });
  await expect(report).toContainText(
    "83% exact agreement across 3 independent reviewers",
  );
  await report.locator("summary").press("Enter");
  await expect(
    report.getByText("1 of 3 pairs agreed · Largest gap of 2 points"),
  ).toBeVisible();
  await expect(report.getByText("3 of 3 pairs agreed · No gap")).toHaveCount(3);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await report.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await report.screenshot({
      path: info.outputPath("agreement-" + width + ".png"),
    });
  }
});
