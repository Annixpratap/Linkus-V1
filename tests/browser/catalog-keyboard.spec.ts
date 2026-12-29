import { expect, test, type Page } from "@playwright/test";
import { openQuiz } from "./open-quiz";

async function traverse(page: Page, key: "Tab" | "Shift+Tab") {
  const focused = page.locator(".candidate-catalog :focus");
  for (let step = 0; step < 40; step++) {
    await page.keyboard.press(key);
    const state = await focused.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return {
        label: el.id || el.textContent,
        top: rect.top,
        bottom: rect.bottom,
        header: document.querySelector(".site-header")!.getBoundingClientRect().bottom,
        viewport: innerHeight,
        history: !!el.closest("aside"),
      };
    });
    expect(state.top, String(state.label)).toBeGreaterThanOrEqual(state.header - 1);
    expect(state.bottom, String(state.label)).toBeLessThanOrEqual(state.viewport + 1);
    if (key === "Tab" ? state.history : state.label === "catalog-search") return;
  }
  throw new Error("Could not reach the end of the catalog keyboard path");
}

test("catalog search preserves typing and keyboard focus through history and reset", async ({ page }, info) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/login");
  await page.getByRole("button", { name: "Continue as Noah", exact: true }).click();
  await page.waitForURL(/\/candidate$/);
  await page.goto("/candidate/quizzes");
  // Ensure the isolated account has a history link even on a fresh database.
  await openQuiz(page, "Machine Learning in Practice");
  await page.waitForURL(/\/(candidate\/attempts|results)\//);

  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/candidate/quizzes?page=1");
    await page.evaluate(() => document.fonts.ready);
    const search = page.getByRole("searchbox");
    const track = page.getByRole("button", { name: "Machine Learning", exact: true });
    await track.press("Enter");
    await expect(track).toHaveAttribute("aria-pressed", "true");
    await expect(track).toBeFocused();
    await traverse(page, "Tab");
    await traverse(page, "Shift+Tab");
    await expect(search).toBeFocused();
    await search.pressSequentially("all");
    await expect(page).toHaveURL(/q=all$/);
    await search.pressSequentially("ocationxyz");
    await expect(page).toHaveURL(/q=allocationxyz$/);
    await expect(search).toHaveValue("allocationxyz");
    await expect(search).toBeFocused();
    await expect(page.getByText(/Showing 0 of/)).toBeVisible();
    await page.getByRole("button", { name: "Reset filters" }).press("Enter");
    await expect(search).toBeFocused();
    await expect(search).toHaveValue("");
    await expect(page).toHaveURL(/\/candidate\/quizzes\?page=1$/);
    await expect(track).toHaveAttribute("aria-pressed", "false");
    const labelTop = await page.locator('label[for="catalog-search"]').evaluate(el => el.getBoundingClientRect().top);
    expect(labelTop).toBeGreaterThanOrEqual(await page.getByRole("banner").evaluate(el => el.getBoundingClientRect().bottom));
    await page.screenshot({ path: info.outputPath(`catalog-reset-${width}.png`) });
  }
});
