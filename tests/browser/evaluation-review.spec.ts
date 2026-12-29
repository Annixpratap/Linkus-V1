import { expect, test } from "@playwright/test";
import { db } from "../../src/lib/db";
import {
  createInterviewRubric,
  publishInterviewRubric,
} from "../../src/features/interviews/rubrics";
import { projectRubric } from "../../src/features/interviews/project-rubric";

test("reviewers compare evidence and candidates see only published feedback", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(90000);
  if (new URL(process.env.DATABASE_URL!).pathname !== "/linkus_e2e")
    throw Error("Expected isolated browser database");
  const title = "Data pipeline " + Date.now();
  const { versionId } = await createInterviewRubric(
    "admin",
    "ml",
    title,
    projectRubric,
  );
  await publishInterviewRubric("admin", versionId);
  await db.interviewerApplication.upsert({
    where: { userId_domainId: { userId: "professional", domainId: "ml" } },
    create: {
      userId: "professional",
      domainId: "ml",
      years: 5,
      profileUrl: "https://example.test",
      references: "Synthetic",
      status: "APPROVED",
    },
    update: { status: "APPROVED" },
  });
  const startsAt = new Date(Date.now() - 7200000);
  const session = await db.interviewSession.create({
    data: {
      candidateId: "candidate",
      interviewerId: "professional",
      domainId: "ml",
      startsAt,
      endsAt: new Date(startsAt.getTime() + 3600000),
      status: "COMPLETED",
    },
  });
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Continue as Alex", exact: true })
    .click();
  await page.waitForURL(/\/(professional|candidate)$/);
  await page.goto("/professional/evaluations");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  const form = page
    .locator("form")
    .filter({ has: page.locator('input[value="' + session.id + '"]') })
    .filter({ hasText: title });
  await expect(form.locator("select")).toHaveCount(4);
  for (const field of await form.locator("select").all())
    await field.selectOption("3");
  const original = "Identified the failing import and led the recovery.";
  await form
    .getByLabel(/Observation for the candidate · Ownership/)
    .fill(original);
  await form
    .getByLabel(/Observation for the candidate · Technical decisions/)
    .fill("Compared two storage options.");
  await form.getByRole("button", { name: "Submit private evaluation" }).click();
  await expect(form).toHaveCount(0, { timeout: 12000 });

  const admin = await browser.newPage();
  await admin.goto("/login");
  await admin
    .getByRole("button", { name: "Continue as Sam", exact: true })
    .click();
  await admin.waitForURL(/\/admin$/);
  const report = admin
    .getByRole("region", { name: "Interview evaluations awaiting review" })
    .locator("article")
    .filter({ hasText: title });
  const editor = admin
    .getByRole("region", { name: "Published evaluation revisions" })
    .locator("details")
    .filter({ hasText: title });
  await expect(report).toContainText("Observations on 2 of 4 criteria");
  await expect(report.getByText("No observation", { exact: true })).toHaveCount(
    2,
  );
  await report.getByRole("button", { name: /Publish to candidate/ }).click();
  await expect(editor).toBeVisible({ timeout: 12000 });
  await editor.locator(":scope > summary").click();
  await editor.getByText("Compare rating levels for Ownership").press("Enter");
  await expect(editor.locator("ol:visible > li")).toHaveCount(5);
  await editor.getByLabel("Rating · Ownership").selectOption("4");
  await expect(
    editor.locator(".criterion-rating").first().locator("span > span:visible"),
  ).toHaveText(projectRubric[0].anchors[4]);
  await admin.setViewportSize({ width: 390, height: 960 });
  await editor
    .getByText("Compare rating levels for Ownership")
    .evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
  await admin.screenshot({ path: info.outputPath("levels-390.png") });
  await editor
    .getByLabel(/Observation for the candidate · Technical decisions/)
    .fill("");
  const additional = "Demonstrated the retry test.";
  await editor
    .getByLabel(/Observation for the candidate · Testing and reliability/)
    .fill(additional);
  const reason = "Internal check of the ownership rating.";
  await editor.getByLabel("Private correction reason").fill(reason);
  await editor
    .getByRole("button", { name: "Create correction revision" })
    .click();
  await expect(report).toContainText("From 3/4 to 4/4", { timeout: 12000 });
  await expect(editor).toHaveCount(0);
  await expect(report).toContainText("original observation still supports");
  await expect(report).toContainText("Observation removed");
  await expect(report).toContainText("Observation added");
  await expect(report).toContainText(reason);
  for (const width of [390, 1440]) {
    await admin.setViewportSize({ width, height: 1000 });
    expect(
      await report.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await report.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await admin.screenshot({
      path: info.outputPath("review-" + width + ".png"),
    });
  }
  const candidate = await browser.newPage();
  await candidate.goto("/login");
  await candidate
    .getByRole("button", { name: "Continue as Maya", exact: true })
    .click();
  await candidate.waitForURL(/\/candidate$/);
  await candidate.goto("/candidate/interviews");
  const feedback = candidate
    .getByRole("region", { name: "Interview feedback" })
    .locator("article")
    .filter({ hasText: title });
  await expect(feedback).toContainText(original);
  await expect(feedback).not.toContainText(additional);
  await report.getByRole("button", { name: /Publish to candidate/ }).click();
  await expect(report).toHaveCount(0, { timeout: 12000 });
  await candidate.reload();
  await expect(feedback).toContainText(additional);
  await expect(feedback).not.toContainText(reason);
  await expect(feedback).not.toContainText("Compared two storage options.");
  await feedback.locator("summary").click();
  await feedback.locator("select").selectOption("northstar");
  await feedback.getByLabel("Report title the company sees").fill(title);
  await feedback.getByRole("button", { name: "Share report" }).click();
  const permission = candidate
    .locator("#interview-permissions form")
    .filter({ hasText: title });
  await candidate.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  await expect(permission).toBeVisible();
  await expect(permission).toContainText(`${title} · Updated score · Shared`);
  for (const width of [390, 1440]) {
    await candidate.setViewportSize({ width, height: 900 });
    await permission.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await candidate.screenshot({
      path: info.outputPath("permissions-" + width + ".png"),
    });
    expect(
      await permission.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
  }
  await permission.getByRole("button", { name: /Stop sharing/ }).click();
  await expect(permission).toHaveCount(0);
  await candidate.close();
  await admin.close();
});
