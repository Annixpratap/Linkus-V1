import { test, expect, chromium } from "@playwright/test";
import path from "node:path";
import { db } from "../../src/lib/db";

for (const interrupted of [false, true]) {
  test(
    interrupted
      ? "interrupted interview preserves playback and cannot restart capture"
      : "synthetic interview records two streams and transcribes both speakers",
    async ({}, info) => {
      test.skip(
        process.env.LINKUS_MEDIA_TEST !== "1",
        "Requires local media worker and speech fixture",
      );
      test.setTimeout(120000);
      if (new URL(process.env.DATABASE_URL!).pathname !== "/linkus_e2e")
        throw Error("Expected isolated browser database");
      const interviewerId = "professional",
        candidateId = "candidate",
        domainId = "ml";
      await db.interviewerApplication.upsert({
        where: { userId_domainId: { userId: interviewerId, domainId } },
        create: {
          userId: interviewerId,
          domainId,
          years: 5,
          profileUrl: "https://example.test",
          references: "Synthetic interview",
          status: "APPROVED",
        },
        update: { status: "APPROVED" },
      });
      const startsAt = new Date(Date.now() - 30000);
      const { id } = await db.interviewSession.create({
        data: {
          candidateId,
          interviewerId,
          domainId,
          startsAt,
          endsAt: new Date(+startsAt + 3600000),
          status: "IN_PROGRESS",
        },
      });
      const browser = await chromium.launch({
        args: [
          "--use-fake-device-for-media-stream",
          "--use-fake-ui-for-media-stream",
          "--use-file-for-fake-audio-capture=" +
            path.resolve(".local/speech.wav"),
        ],
      });
      try {
        const pages = [];
        for (const name of ["Maya", "Alex", "Noah"]) {
          const page = await browser.newPage({
            baseURL: info.project.use.baseURL,
            viewport: { width: name === "Maya" ? 390 : 1280, height: 900 },
          });
          page.on("pageerror", (e) => console.log(e.message));
          await page.goto("/login");
          await page
            .getByRole("button", { name: "Continue as " + name, exact: true })
            .click();
          await page.waitForURL(/\/(candidate|professional)$/);
          if (name === "Noah") {
            expect(
              (
                await page.request.get(
                  "/api/interviews/" + id + "/media?track=candidate",
                )
              ).status(),
            ).toBe(404);
            continue;
          }
          await page.goto("/interviews/" + id + "/recording");
          await page.getByLabel("Recording choice").selectOption("accept");
          await page
            .getByRole("button", { name: "Save recording preference" })
            .click();
          await expect(page.getByRole("status")).toContainText(
            "Preference saved",
          );
          await page.getByText("Open interview room").click();
          pages.push(page);
        }
        // Finish route compilation and outsider checks before starting live heartbeats.
        await pages[0].getByText("Join with camera and microphone").click();
        await expect(pages[0].getByRole("status")).toContainText("Waiting", {
          timeout: 15000,
        });
        await pages[1].getByText("Join with camera and microphone").click();
        for (const page of pages) {
          await expect(page.getByRole("status")).toContainText(
            "Recording audio",
            {
              timeout: 20000,
            },
          );
          await expect
            .poll(() =>
              page
                .locator("video")
                .nth(1)
                .evaluate((v) => (v as HTMLVideoElement).videoWidth),
            )
            .toBeGreaterThan(0);
          await page.screenshot({
            path: info.outputPath(
              "room-" + page.viewportSize()!.width + ".png",
            ),
          });
        }
        await pages[0].waitForTimeout(7500);
        const endpoint = "/api/interviews/" + id + "/media";
        if (interrupted) {
          await pages[0].route("**" + endpoint, (route) => {
            const op = route.request().postDataJSON()?.op;
            return op === "pulse" || op === "leave"
              ? route.abort("internetdisconnected")
              : route.continue();
          });
        } else {
          await pages[0].getByText("Withdraw and leave").click();
        }
        await expect(pages[1].getByRole("status")).toContainText("Waiting", {
          timeout: 20000,
        });
        if (interrupted) {
          await pages[0].unroute("**" + endpoint);
          for (const page of pages) {
            const reason = page.getByText(/Linkus lost contact/);
            await expect(reason).toBeVisible({ timeout: 12000 });
            await expect(page.getByText(/Capture window/)).toBeVisible();
            await expect(page.getByText(/Later conversation/)).toBeVisible();
            await reason.evaluate((el) =>
              el.scrollIntoView({ block: "center", behavior: "instant" }),
            );
            await page.screenshot({
              path: info.outputPath(
                "interruption-" + page.viewportSize()!.width + ".png",
              ),
            });
          }
          await pages[0].getByText("Join with camera and microphone").click();
          for (const page of pages) {
            await expect(page.getByRole("status")).toContainText(
              "Capture has ended and will not restart",
              { timeout: 20000 },
            );
          }
        }
        for (const role of ["candidate", "interviewer"]) {
          await expect(
            pages[0].getByText(new RegExp("s · " + role)).first(),
          ).toBeVisible({ timeout: 45000 });
          for (const page of pages) {
            const res = await page.request.get(
              "/api/interviews/" + id + "/media?track=" + role,
              { headers: { Range: "bytes=0-100" } },
            );
            expect(res.status()).toBe(206);
            const video = page.locator(
              'video[aria-label="' + role + ' recording" i]',
            );
            await video.evaluate(async (element) => {
              const player = element as HTMLVideoElement;
              player.muted = true;
              await player.play();
            });
            await expect
              .poll(() =>
                video.evaluate((v) => (v as HTMLVideoElement).currentTime),
              )
              .toBeGreaterThan(0.2);
            await video.evaluate((v) => (v as HTMLVideoElement).pause());
          }
        }
        await pages[0].getByText("Suggest a correction").first().click();
        await pages[0]
          .getByLabel("Proposed wording for line 1", { exact: true })
          .fill("Synthetic wording");
        await pages[0].getByRole("button", { name: "Send for review" }).click();
        await expect(pages[1].getByText("Correction · pending")).toBeVisible({
          timeout: 12000,
        });
        await pages[1].getByRole("button", { name: "Accept wording" }).click();
        await expect(pages[0].getByText("Correction · accepted")).toBeVisible({
          timeout: 12000,
        });
        if (interrupted) {
          // Simulate the two unavailable-text states after verifying real Whisper output.
          for (const page of pages) {
            await page.route("**" + endpoint, async (route) => {
              if (route.request().postDataJSON()?.op !== "read")
                return route.continue();
              const response = await route.fetch();
              const report = await response.json();
              expect(report.coverage).toEqual({
                candidate: "text",
                interviewer: "text",
              });
              await route.fulfill({
                response,
                json: {
                  ...report,
                  lines: [],
                  corrections: {},
                  coverage: { candidate: "failed", interviewer: "empty" },
                },
              });
            });
            const warning = page.getByText(
              /candidate audio could not be fully processed/,
            );
            await expect(warning).toBeVisible({ timeout: 12000 });
            await expect(
              page.getByText(/No words were detected in the interviewer audio/),
            ).toBeVisible();
            await expect(page.getByText("Suggest a correction")).toHaveCount(0);
            await warning.evaluate((el) =>
              el.scrollIntoView({ block: "center", behavior: "instant" }),
            );
            await page.screenshot({
              path: info.outputPath(
                "coverage-" + page.viewportSize()!.width + ".png",
              ),
            });
          }
        }
      } finally {
        await browser.close();
        await db.$disconnect();
      }
    },
  );
}
