import { expect, test, type Browser } from "@playwright/test";

async function signedIn(browser: Browser, name: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/login");
  await page.getByRole("button", { name: "Continue as " + name, exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  return page;
}

test("an administrator answers a privacy request and creates a quiz", async ({ browser }, info) => {
  test.setTimeout(90000);
  const answer = "Synthetic answer " + Date.now();
  const candidate = await signedIn(browser, "Noah");
  await candidate.goto("/account/privacy");
  await candidate.getByLabel("Request type").selectOption("GRIEVANCE");
  await candidate.getByRole("button", { name: "Record request" }).click();
  await expect(candidate.getByText(/Your request is recorded|already exists/)).toBeVisible();

  const admin = await signedIn(browser, "Sam");
  await admin.goto("/admin/privacy");
  const request = admin.getByRole("region", { name: "grievance · other@demo.local" });
  await request.getByText("Answer this request").click();
  await request.getByLabel("Answer shown to the requester").fill(answer);
  for (const width of [390, 1440]) {
    await admin.setViewportSize({ width, height: 900 });
    expect(await admin.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await admin.screenshot({ path: info.outputPath(`privacy-${width}.png`) });
  }
  await request.getByRole("button", { name: "Save answer" }).click();
  await expect(request).toHaveCount(0);
  await candidate.reload();
  await expect(candidate.getByText(answer)).toBeVisible();

  const title = "Synthetic quiz " + Date.now();
  await admin.goto("/admin");
  await admin.getByText("Create a quiz", { exact: true }).click();
  const form = admin.locator("form").filter({ has: admin.getByRole("button", { name: "Create quiz" }) });
  await form.getByLabel("Domain").selectOption({ label: "Machine Learning" });
  await form.getByLabel("Quiz title").fill(title);
  await form.getByLabel("Question JSON").fill(JSON.stringify([
    { text: "Synthetic question?", topic: "Basics", options: ["A", "B", "C", "D"], correctIndex: 0 },
  ]));
  await form.screenshot({ path: info.outputPath("create-quiz-1440.png") });
  await form.getByRole("button", { name: "Create quiz" }).click();
  await expect(admin.getByRole("heading", { name: title })).toBeVisible();
});
