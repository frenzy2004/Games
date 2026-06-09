import { expect, test } from "@playwright/test";

test("static Tetris app starts and accepts core controls", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Tetris" })).toBeVisible();
  await expect(page.locator("#board")).toBeVisible();
  await expect(page.locator("#next")).toBeVisible();
  await expect(page.locator("#hold")).toBeVisible();

  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.locator("#status")).toHaveText("Playing");

  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.locator("#status")).toHaveText("Paused");

  const nonBlankPixels = await page.locator("#board").evaluate((canvas) => {
    const target = canvas as HTMLCanvasElement;
    const context = target.getContext("2d");
    if (!context) return 0;
    const image = context.getImageData(0, 0, target.width, target.height).data;
    let count = 0;
    for (let index = 3; index < image.length; index += 4) {
      if (image[index] !== 0) count += 1;
    }
    return count;
  });

  expect(nonBlankPixels).toBeGreaterThan(0);
  expect(consoleErrors).toEqual([]);
});

