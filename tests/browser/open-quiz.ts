import { type Page } from "@playwright/test";

// A reused synthetic account may already have an attempt or result.
export async function openQuiz(page: Page, title: string) {
  // Tracks fold in the all-tracks overview; open them before locating a quiz.
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.querySelectorAll("details.track-detail").forEach((d) => ((d as HTMLDetailsElement).open = true)));
  const entry = page.locator(".assessment-entry").filter({
    has: page.getByRole("heading", { name: title, exact: true }),
  });
  const action = entry.locator("button, a");
  const review = await action.getAttribute("aria-haspopup") === "dialog";
  await action.click();
  if (review) {
    await page.getByRole("dialog", { name: title })
      .getByRole("button", { name: "Start quiz" }).click();
  }
}
