import { test, expect, type Page } from "@playwright/test";
import { demoQuestions } from "../../prisma/demo-questions";
import { appliedQuizzes } from "../../prisma/applied-questions";
import { db } from "../../src/lib/db";
import { openQuiz } from "./open-quiz";

async function loseCommittedResponse(page: Page, operation: "save" | "submit") {
  const endpoint = "**/api/attempts/" + new URL(page.url()).pathname.split("/").at(-1);
  const observed: string[] = [];
  await page.route(endpoint, async route => {
    const action = route.request().postDataJSON().operation;
    observed.push(action);
    if (action === operation) {
      const committed = await route.fetch();
      expect(committed.ok()).toBe(true);
      await route.abort("connectionreset");
    } else {
      await route.continue();
    }
  }, { times: 2 });
  return observed;
}
// Long lists now collapse behind disclosures; expand them before locating rows.
async function expandAll(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
}
async function login(page: Page, name: string) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: `Continue as ${name}`, exact: true })
    .click();
  await page.waitForURL(/\/(candidate|professional|admin|employer)$/);
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible();
}
test("all tracks offer a second quiz and a second interview scenario", async ({page},info) => {
  test.setTimeout(60000);
  await login(page,"Noah");
  await page.goto("/candidate/quizzes");
  await expandAll(page);
  for(const {title} of Object.values(appliedQuizzes)) {
    const entry = page.locator(".assessment-entry").filter({has:page.getByRole("heading",{name:title,exact:true})});
    await expect(entry.locator("button, a")).toHaveCount(1);
  }
  await openQuiz(page, "Machine Learning in Practice");
  await page.waitForURL(/\/(candidate\/attempts|results)\//);
  await expect(page.getByRole("heading",{name:"Machine Learning in Practice",level:1})).toBeVisible();
  if (page.url().includes("/attempts/")) {
    await expect(page.locator("fieldset")).toHaveCount(10);
    await expect(page.getByText(appliedQuizzes.ml.questions[0].text,{exact:false})).toBeVisible();
  }
  await page.goto("/candidate/practice");
  const selector = page.locator("details").filter({hasText:"Change scenario"});
  await selector.locator("summary").click();
  await expect(selector.getByRole("listitem")).toHaveCount(7);
  await expect(selector.getByRole("link")).toHaveCount(13);
  for (const width of [390,1440]) {
    await page.setViewportSize({width,height:1250});
    await selector.evaluate(element => element.scrollIntoView({behavior:"instant",block:"start"}));
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await selector.screenshot({path:info.outputPath("scenarios-"+width+".png")});
  }
  await selector.getByRole("link",{name:"Data preparation"}).click();
  await expect(page.getByRole("heading",{name:/A retail model/})).toBeVisible();
  await expect(selector.locator("summary")).toContainText("Data preparation");
  await expect(selector.getByRole("list")).toBeHidden();
  await expect(page.getByRole("link",{name:"Review the syllabus"})).toHaveAttribute("href",/domain=ml&q=Data%20preparation/);
});
test("private project rehearsal uses saved work and keeps drafts in the page", async ({page,browser},info) => {
  test.setTimeout(60000);
  await login(page,"Noah");
  await page.goto("/candidate/profile");
  const title = "Fictional campus library search";
  await page.getByLabel("Project title").first().fill(title);
  await page.getByLabel("What did you build?").first().fill("I added a spelling index to a synthetic library catalog.");
  await page.getByRole("button",{name:"Save candidate profile"}).click();
  await expect(page.getByRole("status")).toContainText("Profile saved.");
  await page.getByRole("link",{name:"Rehearse a saved project"}).click();
  const choice = page.getByLabel("Choose a project");
  await expect(choice.locator("option:checked")).toHaveText(title);
  await expect(page.getByText(/I added a spelling index/)).toBeVisible();
  const editor = page.getByRole("textbox");
  const next = page.getByRole("button",{name:"Next question"});
  await expect(next).toBeDisabled();
  const capture = async (state:string) => {
    for (const width of [390,1440]) {
      await page.setViewportSize({width,height:960});
      await page.evaluate(async () => {
        await document.fonts.ready;
        window.scrollTo({top:0,behavior:"instant"});
      });
      await expect.poll(() => page.evaluate(() =>
        document.querySelector("h1")!.getBoundingClientRect().top >
        document.querySelector("header")!.getBoundingClientRect().bottom
      )).toBe(true);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.screenshot({path:info.outputPath("project-"+state+"-"+width+".png"),fullPage:true});
    }
  };
  await capture("start");
  const token = "PrivateDraft" + Date.now();
  const leaks:string[] = [];
  page.on("request",req=>{
    if (req.method()==="POST" || req.url().includes(token) || req.postData()?.includes(token)) leaks.push(req.method());
  });
  for(let i=0;i<4;i++){
    await editor.fill(token+" answer "+i);
    if (i===0) {
      await next.click();
      await page.getByRole("button",{name:"Back",exact:true}).click();
      await expect(editor).toHaveValue(token+" answer 0");
    }
    if (i===3) await page.getByRole("button",{name:"Review answers"}).click();
    else await next.click();
  }
  await expect(page.getByRole("heading",{name:"Review your answers"})).toBeFocused();
  await expect(page.getByText("Strong evidence",{exact:true})).toHaveCount(4);
  await page.getByRole("button",{name:"Edit Ownership"}).click();
  await editor.fill(token+" revised example");
  await page.getByRole("button",{name:"Review answers"}).click();
  await expect(page.getByText(token+" revised example")).toBeVisible();
  await capture("review");
  page.once("dialog",dialog=>dialog.accept());
  await page.getByRole("button",{name:"Start over"}).click();
  await expect(editor).toHaveValue("");
  await choice.selectOption({label:"Example · Checkout retries"});
  await expect(page.getByText(/You added request IDs/)).toBeVisible();
  await editor.fill(token);
  await expect(choice).toBeDisabled();
  await page.reload();
  await expect(editor).toHaveValue("");
  expect(leaks).toEqual([]);
  const other = await browser.newPage();
  await login(other,"Maya");
  await other.goto("/candidate/practice/project");
  await expect(other.getByLabel("Choose a project")).toBeVisible();
  await expect(other.getByRole("option",{name:title})).toHaveCount(0);
  await other.close();
});
test("private résumé upload, replacement, employer exclusion and removal", async ({page, browser}) => {
  await login(page, "Noah");
  await page.goto("/candidate/profile");
  const endpoint = "/api/candidate/profile/resume";
  const upload = async (name: string) => {
    const buffer = Buffer.from("%PDF-1.4\n% Synthetic " + name + "\n%%EOF");
    await page.getByLabel("Upload résumé (PDF)").setInputFiles({ name, mimeType: "application/pdf", buffer });
    await page.getByRole("button", { name: "Upload PDF" }).click();
    await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
    const file = await page.request.get(endpoint);
    expect(file.status()).toBe(200);
    expect(file.headers()["cache-control"]).toContain("no-store");
    expect(await file.body()).toEqual(buffer);
  };
  await upload("example-a.pdf");
  await upload("example-b.pdf");
  const employer = await browser.newPage();
  await login(employer, "Northstar");
  expect((await employer.request.get(endpoint)).status()).toBe(404);
  await employer.close();
  await page.getByRole("button", { name: "Remove résumé" }).click();
  await expect(page.getByText("No résumé uploaded.")).toBeVisible();
  expect((await page.request.get(endpoint)).status()).toBe(404);
});
test("candidate quiz, resume, sharing, isolation and immediate revocation", async ({
  browser,
}, info) => {
  test.setTimeout(90000);
  const candidateContext = await browser.newContext();
  const candidate = await candidateContext.newPage();
  await login(candidate, "Maya");
  await candidate.goto("/candidate/quizzes");
  await expect(
    candidate.getByRole("button", { name: "Frontend Engineering", exact: true }),
  ).toBeVisible();
  await expect(
    candidate.getByRole("button", { name: "Backend Engineering", exact: true }),
  ).toBeVisible();
  await expect(
    candidate.getByRole("button", { name: "Java Development" }),
  ).toBeVisible();
  await expect(
    candidate.getByRole("button", { name: "Data Structures & Algorithms" }),
  ).toBeVisible();
  await openQuiz(candidate, "Machine Learning Essentials");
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
    const observed = await loseCommittedResponse(candidate, "submit");
    await candidate.getByRole("button", { name: "Submit assessment" }).click();
    await expect(candidate).toHaveURL(/\/results\//);
    expect(observed).toEqual(["submit", "read"]);
  }
  await expect(candidate.getByText("70.0%", { exact: true })).toBeVisible();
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
  await expect(northstar.getByText(/Shared as /)).toBeVisible();
  for (const width of [390, 1440]) {
    await candidate.setViewportSize({width,height:900});
    await northstar.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    expect(await northstar.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await candidate.screenshot({path:info.outputPath("quiz-grant-"+width+".png")});
  }
  const employer = await browser.newPage();
  await login(employer, "Northstar");
  await employer.getByRole("link", { name: "Shared with you" }).click();
  const reportLink = employer.locator('a[href^="'+new URL(resultUrl).pathname+'?grant="]');
  const report = employer.locator("section").filter({has:reportLink}).last();
  await report.getByText("Add to shortlist").click();
  await expect(report.getByText("Remove from shortlist")).toBeVisible();
  const filters = employer.getByRole("navigation", { name: "Filter shared results" });
  await filters.getByRole("link", { name: "Quizzes" }).click();
  await filters.getByRole("link", { name: "Shortlisted only" }).click();
  await expect(employer).toHaveURL(/saved=1/);
  await report.getByText("Request contact").click();
  await expect(report.getByText(/Awaiting reply/)).toBeVisible();
  const inbox=await candidate.context().newPage();
  await inbox.goto("/candidate");
  const grant=await report.locator('input[name="grant"]').inputValue();
  const target=inbox.locator("#contact-requests li").filter({has:inbox.locator('input[value="'+grant+'"]')});
  await target.getByRole("button",{name:/^Interested/}).click();
  await expect(target.getByText("Withdraw interest")).toBeVisible();
  await employer.reload();
  await expect(report.getByText(/Contact .*Interested/)).toBeVisible();
  for(const width of [390,1440]){
    await employer.setViewportSize({width,height:980});
    await employer.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
    expect(await employer.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await employer.screenshot({path:info.outputPath("recruiter-"+width+".png"),fullPage:true});
  }
  await inbox.close();
  await reportLink.click();
  await expect(employer.getByText("Shared result", { exact: true })).toBeVisible();
  await expect(employer.getByRole("heading", { name: /Shared with Northstar/ })).toBeVisible();
  await expect(employer.getByText("70.0%", { exact: true })).toBeVisible();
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
  await employer.goto("/employer?view=shared&saved=1");
  await expect(report).toHaveCount(0);
  await candidateContext.close();
  await employer.close();
  await stranger.close();
  await other.close();
});
test("private practice offers a follow-up and syllabus on both layouts",async({page},info)=>{
  await login(page,"Noah");
  await page.getByRole("link",{name:"Practice",exact:true}).click();
  const semantic = process.env.LINKUS_SEMANTIC_TEST==="1";
  await page.getByLabel(/Your answer/).fill(semantic?
    "I would compare with a system that lets every purchase go through, which achieves the same success rate.":
    "I would compare with a baseline.");
  await page.getByText("Get feedback").click();
  await expect(page.getByText("Coach feedback")).toBeVisible();
  if(semantic) await expect(page.getByText(/Check your comparison on 1,000 payments/)).toBeVisible();
  await page.getByLabel(/Your answer/).fill("Missed fraud costs more than false positives.");
  await page.getByText("Get feedback").click();
  await expect(page.getByText(/later payments/)).toBeVisible();
  await page.getByLabel(/Your answer/).fill("I would split by time, then test for leakage.");
  await page.getByText("Get feedback").click();
  await expect(page.getByText("Practice again")).toBeVisible();
  for(const width of [390,1440]){
    await page.setViewportSize({width,height:980});
    await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath("practice-"+width+".png"),fullPage:true});
  }
  await page.getByText("Review the syllabus").click();
  await expect(page).toHaveURL(/domain=ml/);
});
test("private practice asks for reasoning on copied, fragmentary and opposing answers", async ({ page }, info) => {
  await login(page, "Noah");
  await page.goto("/candidate/practice?topic=evaluation");
  const opening = await page.getByRole("heading", { name: /Only one payment/ }).innerText();
  for (const [answer, message] of [
    [opening, "The reply repeats a question"],
    ["precision, recall, threshold", "Choose one idea"],
    ["I would release it. I would not release it.", "These statements point in opposite directions"],
  ]) {
    await page.getByLabel(/Your answer/).fill(answer);
    await page.getByText("Get feedback").click();
    await expect(page.getByRole("paragraph").filter({ hasText: message })).toBeVisible();
  }
  await expect(page.getByText("Practice again")).toBeVisible();
  await expect(page.getByText(/Practice rating · \d+ of \d+ key points addressed/)).toBeVisible();
  // The completed session is saved privately and listed in the candidate's history.
  await page.reload();
  const history = page.getByRole("region", { name: "Your practice history" });
  await expect(history.getByText(/key points · Only one payment/).first()).toBeVisible();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await history.locator("summary").first().evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.screenshot({ path: info.outputPath("clarification-" + width + ".png") });
  }
});
test("professional applies and administrator reviews", async ({ browser }) => {
  test.setTimeout(90000);
  const professional = await browser.newPage();
  await login(professional, "Alex");
  await professional.goto("/professional/domains");
  await expect(
    professional.getByRole("heading", { name: "Your applications" }),
  ).toBeVisible();
  const existingMlApplication = professional.locator("article").filter({
    has: professional.getByRole("heading", {
      name: "Machine Learning",
      exact: true,
    }),
  });
  if (!(await existingMlApplication.count())) {
    const apply = professional.locator("details").filter({ has: professional.getByText("Apply for another domain") });
    if (await apply.count() && !(await apply.evaluate((el) => (el as HTMLDetailsElement).open)))
      await apply.locator("summary").click();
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
  const admin = await browser.newPage();
  await login(admin, "Sam");
  const form = admin.getByRole("group", {
    name: "Alex Morgan · Machine Learning",
    exact: true,
  });
  // An accumulated local database can hold this application on a later page.
  if (await form.count()) {
    await form
      .getByLabel("Decision reason")
      .fill("Reviewed synthetic demonstration profile.");
    await form.getByRole("button", { name: "Approve application" }).click();
    await expect(form.getByText("APPROVED", { exact: true })).toBeVisible();
  }
  await professional.reload();
  await expect(
    existingMlApplication.getByText("Approved", { exact: true }),
  ).toBeVisible();
  await admin.close();
  await professional.close();
});

test("administrator steps aside from a conflicted application", async ({ page }) => {
  const name = "Synthetic applicant " + crypto.randomUUID().slice(0, 8);
  const applicant = await db.user.create({
    data: { name, email: crypto.randomUUID() + "@example.test", roles: { create: { role: "CANDIDATE" } } },
  });
  const { id } = await db.interviewerApplication.create({
    data: { userId: applicant.id, domainId: "ml", years: 4, profileUrl: "https://example.test", references: "Synthetic reference" },
  });
  await login(page, "Sam");
  const card = page.getByRole("group", { name: name + " · Machine Learning", exact: true });
  await card.getByText("I have a conflict of interest").press("Enter");
  const reason = "Synthetic reason: former colleague";
  await card.getByLabel("Private reason").fill(reason);
  const capture = async (state: string) => {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await card.screenshot({ path: test.info().outputPath(state + "-" + width + ".png") });
    }
  };
  await capture("form");
  await card.getByRole("button", { name: "Step aside" }).press("Enter");
  await expect(card).toContainText("Another administrator must decide this application.");
  await expect(card).toContainText("Stepped aside: Sam");
  await expect(card.getByRole("button")).toHaveCount(0);
  await capture("recused");
  await page.reload();
  await expect(card).toContainText("Another administrator must decide this application.");
  await expect(page.locator("body")).not.toContainText(reason);
  expect((await db.interviewerApplication.findUniqueOrThrow({ where: { id } })).status).toBe("PENDING");
});

test("administrator drafts, edits and publishes an assessment", async ({
  page, browser,
}) => {
  test.setTimeout(90000);
  await login(page, "Sam");
  await page.getByText("Create a draft version", { exact: true }).click();
  const form = page.locator("form").filter({
    has: page.locator("select[name=assessmentId]"),
  });
  const quizTitle = "Machine Learning Essentials";
  await form.getByLabel("Assessment").selectOption({ label: quizTitle });
  await form
    .locator("textarea[name=questions]")
    .fill(JSON.stringify(demoQuestions));
  await form.getByRole("button", { name: "Create draft", exact: true }).click();
  await expect(form.getByRole("status")).toContainText("Draft created.");
  await page.reload();
  await page
    .locator("div.divider")
    .filter({ has: page.getByRole("heading", { name: quizTitle, exact: true }) })
    .getByRole("link", { name: /Version .* DRAFT/ })
    .first()
    .click();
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
  await expect(page.getByText("PUBLISHED", { exact: true })).toBeVisible();
  const versionId = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Assessment versions" }),
  ).toBeVisible();
  await page.getByRole("link",{name:"Workflow measures"}).click();
  await expect(page.getByText("Calibration agreement")).toBeVisible();
  for(const width of [390,1440]){
    await page.setViewportSize({width,height:980});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:test.info().outputPath("metrics-"+width+".png"),fullPage:true});
  }

  // Exercise the last seconds of this fresh version without changing server time.
  if (new URL(process.env.DATABASE_URL!).pathname !== "/linkus_e2e")
    throw Error("Expected isolated browser database");
  const student = await browser.newPage();
  await student.emulateMedia({ reducedMotion: "reduce" });
  await login(student, "Noah");
  await student.goto("/candidate/quizzes");
  await expandAll(student);
  const entry = student.locator(".assessment-entry").filter({ hasText: "Machine Learning Essentials" });
  const review = entry.getByRole("button", { name: /^Review quiz · Machine Learning Essentials · version \d+$/ });
  const dialog = student.getByRole("dialog", { name: "Machine Learning Essentials" });
  const attempts = () => db.attempt.count({ where: { userId: "other", versionId } });
  for (const width of [320, 390, 1440]) {
    await student.setViewportSize({ width, height: 844 });
    await review.press("Enter");
    const cancel = dialog.getByRole("button", { name: "Cancel" });
    await expect(cancel).toBeFocused();
    await expect(dialog).toContainText("One attempt");
    await expect(dialog.getByRole("button", { name: "Start quiz" })).toBeInViewport({ ratio: 1 });
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await student.screenshot({path:test.info().outputPath("review-quiz-"+width+".png")});
    if (width === 390) await cancel.click();
    else await student.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(review).toBeFocused();
    expect(await attempts()).toBe(0);
  }
  await review.click();
  await dialog.getByRole("button", { name: "Start quiz" }).click();
  await student.waitForURL(/\/candidate\/attempts\//);
  expect(await attempts()).toBe(1);
  const attemptUrl = student.url();
  await student.goto("/candidate/quizzes");
  await expect(entry.locator("button")).toHaveCount(0);
  await entry.getByRole("link", { name: /^Resume quiz · Machine Learning Essentials · version \d+$/ }).click();
  await expect(student).toHaveURL(attemptUrl);
  const submit = student.getByRole("button", { name: "Submit assessment" });
  const confirmation = student.getByRole("dialog");
  const firstRadio = student.locator("fieldset").first().getByRole("radio").first();
  await submit.click();
  await expect(confirmation).toContainText("10 questions are unanswered");
  await student.keyboard.press("Escape");
  await expect(submit).toBeFocused();
  await firstRadio.press("Space");
  await expect(student.getByRole("status")).toContainText("Saved.");
  for (const width of [390, 1440]) {
    await student.setViewportSize({ width, height: 844 });
    await submit.click();
    await expect(confirmation).toContainText("9 questions are unanswered");
    const goBack = confirmation.getByRole("button", { name: "Go to question 2" });
    await expect(goBack).toBeFocused();
    await student.screenshot({path:test.info().outputPath("submission-"+width+".png")});
    await student.keyboard.press("Enter");
    const nextQuestion = student.locator("fieldset").nth(1);
    await expect(nextQuestion.getByRole("radio").first()).toBeFocused();
    await expect(nextQuestion.locator(":checked")).toHaveCount(0);
    expect(await nextQuestion.evaluate(el => el.getBoundingClientRect().top))
      .toBeGreaterThanOrEqual(await student.locator(".quiz-deadline").evaluate(el => el.getBoundingClientRect().bottom));
  }
  const attemptApi = "**/api/attempts/" + attemptUrl.split("/").at(-1);
  const middle = student.locator("fieldset").nth(5);
  const choice = middle.getByRole("radio").first();
  for (const width of [320, 390, 1440]) {
    await student.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    await student.getByRole("link", { name: "Question 6, not answered", exact: true }).click();
    await expect(student.getByRole("timer")).toHaveCount(1);
    await expect(student.getByRole("timer")).toBeInViewport({ ratio: 1 });
    await student.route(attemptApi, route => route.fulfill({
      status: 503, json: { error: "Unavailable" },
    }), { times: 1 });
    await choice.press("Space");
    await expect(student.getByRole("status")).toContainText("Save failed. Try again.");
    await expect(student.getByRole("status")).toBeInViewport({ ratio: 1 });
    await expect(choice).toBeFocused();
    await expect(choice).not.toBeChecked();
    const barBottom = await student.locator(".quiz-deadline").evaluate(el => el.getBoundingClientRect().bottom);
    expect(await middle.evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(barBottom);
    expect(await student.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await student.screenshot({ path: test.info().outputPath("save-failure-"+width+".png") });
    await student.keyboard.press("Shift+Tab");
    const previousOption = student.locator("fieldset").nth(4).locator(".option:focus-within");
    await expect(previousOption).toBeInViewport({ ratio: 1 });
    expect(await previousOption.evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(barBottom);
  }
  await student.route(attemptApi, route => route.abort("failed"), { times: 2 });
  await choice.press("Space");
  await expect(student.getByRole("status")).toContainText("Unconfirmed");
  await expect(choice).not.toBeChecked();
  const observed = await loseCommittedResponse(student, "save");
  await choice.press("Space");
  await expect(student.getByRole("status")).toHaveText("Saved.");
  expect(observed).toEqual(["save", "read"]);
  await expect(choice).toBeChecked();
  await student.route(attemptApi, route => route.fulfill({
    status: 503, json: { error: "Submission unavailable" },
  }), { times: 1 });
  await submit.click();
  const submission = student.waitForRequest(attemptApi);
  await confirmation.getByRole("button", { name: "Submit anyway" }).click();
  expect((await submission).postDataJSON()).toEqual({ operation: "submit" });
  await expect(student.getByRole("status")).toContainText("Submission unavailable");
  const attempt = await db.attempt.update({
    where: { userId_versionId: { userId: "other", versionId } },
    data: { deadline: new Date(Date.now() + 20000) },
  });
  const path = `/candidate/attempts/${attempt.id}`;
  await student.goto(path);
  await expect(student.locator(".quiz-deadline.is-warning")).toBeVisible();
  const radios = student.locator("fieldset").first().getByRole("radio");
  await radios.first().press("ArrowDown");
  await expect(student.getByRole("status")).toContainText("Saved.");
  await expect(radios.nth(1)).toBeFocused();
  await student.route(`**/api/attempts/${attempt.id}`, route =>
    route.fulfill({ status: 503, json: { error: "Save failed" } }), { times: 1 });
  await radios.nth(1).press("ArrowDown");
  await expect(student.getByRole("status")).toContainText("Save failed");
  await expect(radios.nth(1)).toBeChecked();
  await student.reload();
  await expect(radios.nth(1)).toBeChecked();
  await submit.click();
  await expect(confirmation).toBeVisible();
  await expect(student).toHaveURL(/\/results\//, { timeout: 30000 });
  const resultUrl = student.url();
  await student.goto(path);
  await expect(student).toHaveURL(resultUrl);
  await student.goto("/candidate/quizzes");
  await expandAll(student);
  await expect(entry.locator("button, a")).toHaveCount(1);
  for (const width of [390, 1440]) {
    await student.setViewportSize({width,height:900});
    await entry.screenshot({path:test.info().outputPath("completed-quiz-"+width+".png")});
  }
  await entry.getByRole("link", { name: /^View result · Machine Learning Essentials · version \d+$/ }).click();
  await expect(student).toHaveURL(resultUrl);
  await student.close();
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
    page.getByText("Your next step", { exact: true }),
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
  const menu=page.getByRole("button",{name:"Menu",exact:true});
  const practice=page.getByRole("link",{name:"Practice",exact:true});
  for (const width of [320,390,768]) {
    await page.setViewportSize({width,height:844});
    await expect(menu).toBeVisible();
    expect(await page.getByRole("banner").evaluate(header=>header.clientHeight)).toBeLessThan(76);
    await menu.press("Enter");
    await expect(practice).toBeVisible();
    await expect(page.getByRole("link",{name:"Administration"})).toHaveCount(0);
    await expect(page.getByRole("link",{name:"Shared results"})).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:testInfo.outputPath("menu-"+width+".png")});
    await practice.focus();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await expect(practice).toBeHidden();
  }
  await menu.click();
  await practice.click();
  await expect(page).toHaveURL(/candidate\/practice/);
  await expect(menu).toHaveAttribute("aria-expanded","false");
  await page.setViewportSize({width:1440,height:900});
  await expect(practice).toHaveAttribute("aria-current","page");
  await expect(menu).toBeHidden();
  const response = await page.request.post("/api/attempts/unknown", {
    headers: { Origin: "https://unrelated.example" },
    data: { operation: "submit" },
  });
  expect(response.status()).toBe(403);
  const address = new URL(page.url());
  for (const origin of [`http://localhost:${address.port}`, "http://127.0.0.1:3000"]) {
    const cross = await page.request.post("/api/attempts/unknown", {
      headers: { Origin: origin },
      data: { operation: "read" },
    });
    expect(cross.status()).toBe(403);
  }
});

test("approved interviewer publishes a slot and candidate books it", async ({ browser }, testInfo) => {
  test.setTimeout(180000);
  const professionalContext = await browser.newContext();
  const professional = await professionalContext.newPage();
  await login(professional, "Alex");
  await professional.goto("/professional?sessions=all");
  const dates = await professional.locator('time[datetime]').evaluateAll(nodes => nodes.map(n => Date.parse(n.getAttribute('datetime')!)).filter(Number.isFinite));
  await professional.goto("/professional/availability");
  dates.push(...await professional.locator('time[datetime]').evaluateAll(nodes => nodes.map(n => Date.parse(n.getAttribute('datetime')!)).filter(Number.isFinite)));
  const form = professional.locator('form').filter({has: professional.locator('input[name=localStartsAt]')});
  await expect(form).toBeVisible();
  const start = new Date(Math.max(Date.now() + 7 * 86400000, ...dates) + 86400000);
  start.setUTCHours(12, 0, 0, 0);
  await form.getByLabel('Start date and time').fill(start.toISOString().slice(0,16));
  await form.getByLabel('IANA timezone').fill('UTC');
  await form.getByRole('button', {name:'Publish availability',exact:true}).click();
  await expect(form.getByRole('status')).toContainText('Availability published', {timeout: 20000});
  const candidate = await browser.newPage();
  await login(candidate, 'Maya');
  await candidate.goto('/candidate/interviews');
  await expandAll(candidate);
  const slot = candidate.locator('section[aria-labelledby="interview-slots-heading"] li').filter({has:candidate.locator(`time[datetime="${start.toISOString()}"]`)});
  const button = slot.getByRole('button', {name:/Book this time: .*UTC/});
  await expect(button).toBeVisible();
  for(const width of [390,1440]) {
    await candidate.setViewportSize({width,height:1000});
    await slot.scrollIntoViewIfNeeded();
    expect(await candidate.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await candidate.screenshot({path:testInfo.outputPath(`booking-${width}.png`)});
  }
  await button.click();
  const session = candidate.locator('section[aria-labelledby="sessions-heading"] li').filter({has:candidate.locator(`time[datetime="${start.toISOString()}"]`)});
  await expandAll(candidate);
  await expect(session).toContainText('Scheduled');
  const reminder=decodeURIComponent((await session.getByText(/Add a 15-minute/).getAttribute("href"))!);
  expect(reminder).toContain("TRIGGER:-PT15M");
  expect(reminder).toContain("DTSTART:"+start.toISOString().replace(/[-:]/g,"").replace(".000",""));
  await expect(slot).toHaveCount(0);
  await professional.goto("/professional?sessions=all");
  const scheduled = professional.locator('section[aria-labelledby="sessions-heading"] li').filter({has:professional.locator(`time[datetime="${start.toISOString()}"]`)});
  async function openSession() {
    await expect(scheduled).toHaveCount(1);
    await expect(scheduled.getByRole("button", {
      name: "Change interview time", includeHidden: true,
    })).toBeEnabled({timeout: 20000});
    if (!(await scheduled.isVisible())) {
      await professional.locator('section[aria-labelledby="sessions-heading"] > details > summary')
        .filter({hasText:/more session/}).click();
    }
    const options = scheduled.locator(":scope > details");
    if (!(await options.evaluate(el => el.hasAttribute("open")))) {
      await options.locator(":scope > summary").click();
    }
  }
  await expect(scheduled).toContainText('Maya');
  const alternate = new Date(start.getTime() + 7200000);
  await professional.goto("/professional/availability");
  await form.getByLabel('Start date and time').fill(alternate.toISOString().slice(0,16));
  await form.getByLabel('IANA timezone').fill('UTC');
  await form.getByRole('button', {name:'Publish availability',exact:true}).click();
  await expect(form.getByRole('status')).toContainText('Availability published', {timeout: 20000});
  await professional.goto("/professional?sessions=all");
  await openSession();
  const picker = scheduled.getByLabel("New time");
  await expect(picker).toHaveCount(0);
  for (const width of [390, 1440]) {
    await professional.setViewportSize({width,height:950});
    await scheduled.getByRole("button",{name:"Change interview time"}).press("Enter");
    await expect(picker).toBeVisible();
    await expect(picker.locator("option")).toContainText([/Choose an open time/, /UTC/]);
    await picker.evaluate(el => el.scrollIntoView({block:"center",behavior:"instant"}));
    expect(await professional.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await professional.screenshot({path:testInfo.outputPath(`reschedule-${width}.png`)});
    await scheduled.getByRole("button",{name:"Hide available times"}).click();
    await expect(picker).toHaveCount(0);
  }
  await session.getByRole('link', {name:'Recording preferences'}).click();
  await expect(candidate.getByRole('heading', {name:'Recording preferences'})).toBeVisible();
  await candidate.getByLabel('Recording choice').selectOption('accept');
  await candidate.getByRole('button', {name:'Save recording preference'}).click();
  await expect(candidate.getByRole('status')).toContainText('Preference saved');
  await candidate.reload();
  await expect(candidate.getByText('Allowed for local demonstration', {exact:true})).toBeVisible();
  await candidate.getByLabel('Recording choice').selectOption('decline');
  await candidate.getByRole('button', {name:'Save recording preference'}).click();
  await expect(candidate.getByRole('status')).toContainText('Recording declined');
  await expect(candidate.getByLabel('Recording choice')).toHaveValue('decline');
  for (const width of [390,1440]) {
    await candidate.setViewportSize({width,height:1000});
    await candidate.screenshot({path:testInfo.outputPath(`consent-${width}.png`),fullPage:true});
    expect(await candidate.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  const outsider = await browser.newPage();
  await login(outsider, 'Noah');
  await outsider.goto(candidate.url());
  await expect(outsider.getByRole('heading', {name:'Recording preferences'})).toHaveCount(0);
  await outsider.close();
  const assigned = scheduled;
  const review = assigned.getByRole("link", { name: /Review candidate profile/ });
  await expect(review).toBeVisible();
  const profileUrl = await review.getAttribute("href");
  const profilePage = await professional.context().newPage();
  await profilePage.goto(profileUrl!);
  await expect(profilePage.locator(".interview-profile")).toBeVisible();
  await assigned.getByText("Declare a potential conflict").click();
  const explanation = "Synthetic conflict " + start.toISOString();
  await assigned.getByLabel("Private explanation").fill(explanation);
  await assigned.getByRole("button", { name: "Send declaration" }).click();
  await expect(assigned.getByText(/awaiting private review/)).toBeVisible({ timeout: 20000 });
  await expect(review).toHaveCount(0);
  await profilePage.reload();
  await expect(profilePage.locator(".interview-profile")).toHaveCount(0);
  const admin = await browser.newPage();
  await login(admin, "Sam");
  const declaration = admin.locator("article").filter({ hasText: explanation });
  await declaration.getByLabel("Private operator note").fill("Synthetic review complete");
  await declaration.getByRole("button", { name: "Clear declaration" }).click();
  await expect(declaration).toHaveCount(0);
  await professional.reload();
  await openSession();
  await expect(review).toBeVisible();
  await profilePage.reload();
  await expect(profilePage.locator(".interview-profile")).toBeVisible();
  await admin.close();
  await profilePage.close();
  await candidate.close();
  await professionalContext.close();
});

test("opening a leaderboard profile starts the review timer once", async ({ page }) => {
  // Seeded synthetic listing; reset it so the measure starts from a clean state.
  const id = "demo-priya-northstar";
  await db.interviewEvaluationShare.update({ where: { id }, data: { reviewStartedAt: null, shortlistedAt: null } });
  await login(page, "Northstar");
  const row = page.locator("details").filter({ has: page.getByText("Priya Raman", { exact: true }) }).first();
  await row.locator(":scope > summary").click();
  await expect.poll(async () => (await db.interviewEvaluationShare.findUnique({ where: { id } }))?.reviewStartedAt ?? null).not.toBeNull();
  const started = (await db.interviewEvaluationShare.findUnique({ where: { id } }))!.reviewStartedAt;
  // Closing and reopening does not restart the measure.
  await row.locator(":scope > summary").click();
  await row.locator(":scope > summary").click();
  await page.waitForTimeout(500);
  expect((await db.interviewEvaluationShare.findUnique({ where: { id } }))!.reviewStartedAt).toEqual(started);
  await row.getByRole("button", { name: "Add to shortlist" }).click();
  await expect.poll(async () => (await db.interviewEvaluationShare.findUnique({ where: { id } }))?.shortlistedAt ?? null).not.toBeNull();
});
