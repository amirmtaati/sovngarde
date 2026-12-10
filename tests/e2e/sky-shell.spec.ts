import { expect, test } from "@playwright/test";

test("applies theme colors from the keyboard", async ({ page }) => {
  await page.goto("/");
  const heading = page.getByRole("heading", { name: "Sovngarde" });
  const picker = page.getByRole("combobox", { name: "Sky theme" });

  await expect(heading).toHaveCSS("color", "rgb(127, 212, 255)");
  await page.keyboard.press("Tab");
  await expect(picker).toBeFocused();
  await picker.press("ArrowDown");

  // Some engines open the native select before committing the option.
  await picker.press("Enter");
  await expect(picker).toHaveValue("ember");
  await expect(heading).toHaveCSS("color", "rgb(255, 159, 107)");
});

test("keeps the starfield still under reduced motion and resumes when enabled", async ({
  page,
}) => {
  await page.goto("/");
  const canvas = page.locator("canvas");
  const aurora = page.locator(".sky-aurora-first");
  await expect(page).toHaveTitle("Sovngarde");
  await expect(aurora).toHaveCSS("animation-name", "none");
  await expect
    .poll(() =>
      canvas.evaluate((surface: HTMLCanvasElement) => {
        const context = surface.getContext("2d");
        return context
          ?.getImageData(0, 0, surface.width, surface.height)
          .data.some((channel, index) => index % 4 === 3 && channel > 0);
      }),
    )
    .toBe(true);

  const snapshot = () =>
    canvas.evaluate((surface: HTMLCanvasElement) => surface.toDataURL());
  const still = await snapshot();
  await page.mouse.move(70, 90);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(await snapshot()).toBe(still);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(aurora).toHaveCSS("animation-name", "aurora-drift");
  await expect.poll(snapshot).not.toBe(still);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(snapshot).toBe(still);
});

test("supports a keyboard-operated glass dialog and keeps the selected theme on navigation", async ({
  page,
}) => {
  await page.goto("/dev/ui");
  const picker = page.getByRole("combobox", { name: "Sky theme" });
  await picker.selectOption("void");
  const trigger = page.getByRole("button", { name: "Open dialog" });
  const close = page.getByRole("button", { name: "Close", exact: true });
  const dialog = page.getByRole("dialog", { name: "Glass dialog" });
  await expect(
    page.getByRole("button", { name: "Disabled button" }),
  ).toBeDisabled();

  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await expect(close).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await page.getByRole("link", { name: "Back to the sky" }).click();
  await expect(page.getByRole("heading", { name: "Sovngarde" })).toBeVisible();
  await expect(picker).toHaveValue("void");
});
