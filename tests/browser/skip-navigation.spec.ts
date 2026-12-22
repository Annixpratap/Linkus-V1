import { expect, test } from "@playwright/test";

test("keyboard users can skip the sticky header and enter the page", async ({ page }, info) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const route of ["/", "/candidate"]) {
    if (route === "/candidate") {
      await page.goto("/login");
      await page.getByRole("button", { name: "Continue as Noah", exact: true }).click();
      await page.waitForURL(/\/candidate$/);
    }
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      await page.keyboard.press("Tab");
      const skip = page.getByRole("link", { name: "Skip to content" });
      await expect(skip).toBeFocused();
      await expect(skip).toBeInViewport({ ratio: 1 });
      await page.keyboard.press("Enter");
      const main = page.getByRole("main");
      await expect(main).toBeFocused();
      const headerBottom = await page.getByRole("banner").evaluate(el => el.getBoundingClientRect().bottom);
      expect(await main.evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(headerBottom - 1);
      await page.keyboard.press("Tab");
      await expect(main.locator(":focus")).toBeInViewport({ ratio: 1 });
      expect(await main.locator(":focus").evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(headerBottom);
      await page.screenshot({ path: info.outputPath(`skip-${route.slice(1) || "home"}-${width}.png`) });
    }
  }
});
