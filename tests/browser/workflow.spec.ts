import { test, expect, type Page } from "@playwright/test";
import { demoQuestions } from "../../prisma/demo-questions";
async function login(page: Page, name: string) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: `Continue as ${name}`, exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible();
}
test("candidate quiz, resume, sharing, isolation and immediate revocation", async ({
  browser,
}) => {
  const candidate = await browser.newPage();
  await login(candidate, "Maya");
  await candidate
    .getByRole("button", { name: "Start or resume quiz" })
    .first()
    .click();
  await expect(candidate).toHaveURL(/\/(candidate\/attempts|results)\//);
  const submit = candidate.getByRole("button", { name: "Submit assessment" });
  await expect(
    submit.or(candidate.getByRole("heading", { name: "Topic breakdown" })),
  ).toBeVisible();
  if (await submit.count()) {
    const questions = candidate.locator("fieldset");
    for (let i = 0; i < 10; i++) {
      const radio = questions
        .nth(i)
        .getByRole("radio")
        .nth(i < 7 ? 0 : 1);
      if (!(await radio.isChecked())) {
        await radio.check();
        await expect(candidate.getByRole("status")).toContainText("Saved.");
      }
    }
    await candidate.reload();
    await expect(candidate.locator("input:checked")).toHaveCount(10);
    await candidate.getByRole("button", { name: "Submit assessment" }).click();
  }
  await expect(candidate.getByText("70%", { exact: true })).toBeVisible();
  const resultUrl = candidate.url();
  const northstar = candidate.locator("form").filter({
    has: candidate.getByRole("heading", { name: "Northstar Labs" }),
  });
  if (await northstar.getByRole("button", { name: "Revoke access" }).count())
    await northstar.getByRole("button", { name: "Revoke access" }).click();
  await northstar.getByRole("button", { name: "Share result" }).click();
  await expect(
    northstar.getByRole("button", { name: "Revoke access" }),
  ).toBeVisible();
  const employer = await browser.newPage();
  await login(employer, "Northstar");
  await employer.goto(resultUrl);
  await expect(employer.getByText("70%", { exact: true })).toBeVisible();
  const stranger = await browser.newPage();
  await login(stranger, "Orbit");
  await stranger.goto(resultUrl);
  await expect(
    stranger.getByRole("heading", { name: "Result unavailable" }),
  ).toBeVisible();
  const other = await browser.newPage();
  await login(other, "Noah");
  await other.goto(resultUrl);
  await expect(
    other.getByRole("heading", { name: "Result unavailable" }),
  ).toBeVisible();
  await northstar.getByRole("button", { name: "Revoke access" }).click();
  await expect(
    northstar.getByRole("button", { name: "Share result" }),
  ).toBeVisible();
  await employer.reload();
  await expect(
    employer.getByRole("heading", { name: "Result unavailable" }),
  ).toBeVisible();
  await candidate.close();
  await employer.close();
  await stranger.close();
  await other.close();
});
test("professional applies and administrator reviews", async ({ browser }) => {
  const professional = await browser.newPage();
  await login(professional, "Alex");
  if (
    await professional
      .getByRole("button", { name: "Submit application" })
      .count()
  ) {
    const available = professional.locator(
      "select[name=domainId] option[value=ml]",
    );
    if (await available.count()) {
      await professional
        .getByLabel("Domain", { exact: true })
        .selectOption("ml");
      await professional.getByLabel("Years of relevant experience").fill("5");
      await professional
        .getByLabel("Professional profile URL")
        .fill("https://example.test/alex");
      await professional
        .getByLabel("Supporting references")
        .fill("Synthetic reference for demo verification.");
      await professional
        .getByRole("button", { name: "Submit application" })
        .click();
    }
  }
  const admin = await browser.newPage();
  await login(admin, "Sam");
  const form = admin.locator("form").filter({
    has: admin.getByRole("heading", {
      name: "Alex Morgan · Machine Learning",
      exact: true,
    }),
  });
  await form
    .getByLabel("Decision reason")
    .fill("Reviewed synthetic demonstration profile.");
  await form.getByRole("button", { name: "Approve application" }).click();
  await expect(form.getByText("APPROVED", { exact: true })).toBeVisible();
  await professional.reload();
  await expect(
    professional.getByText("APPROVED", { exact: true }),
  ).toBeVisible();
  await admin.close();
  await professional.close();
});

test("administrator drafts, edits and publishes an assessment", async ({
  page,
}) => {
  await login(page, "Sam");
  await page.getByText("Create a draft version", { exact: true }).click();
  const form = page
    .locator("form")
    .filter({
      has: page.getByRole("button", { name: "Create draft", exact: true }),
    });
  await form
    .locator("textarea[name=questions]")
    .fill(JSON.stringify(demoQuestions));
  await form.getByRole("button", { name: "Create draft", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/versions\//);
  const question = page
    .locator("form")
    .filter({
      has: page.getByRole("group", { name: "Question 1", exact: true }),
    });
  await question
    .locator("textarea[name=text]")
    .fill("Which task is a supervised learning example?");
  const saved = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.url() === page.url(),
  );
  await question.getByRole("button", { name: "Save question" }).click();
  await saved;
  await page.reload();
  await expect(question.locator("textarea[name=text]")).toHaveValue(
    "Which task is a supervised learning example?",
  );
  await page.getByRole("button", { name: "Publish reviewed version" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(
    page.getByRole("heading", { name: "Assessment versions" }),
  ).toBeVisible();
});

test("candidate workspace fits desktop and mobile and rejects cross-origin writes", async ({
  page,
}, testInfo) => {
  await login(page, "Maya");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: testInfo.outputPath("desktop.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("heading", { name: /Make your next step count/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("mobile.png"),
    fullPage: true,
  });
  const response = await page.request.post("/api/attempts/unknown", {
    headers: { Origin: "https://unrelated.example" },
    data: { operation: "submit" },
  });
  expect(response.status()).toBe(403);
});
