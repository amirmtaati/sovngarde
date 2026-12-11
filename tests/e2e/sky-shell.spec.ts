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

test("reads the local roadmap library and surfaces a newer format without overwriting it", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Your sky is empty.");
  const writeRoadmap = (schemaVersion: number) =>
    page.evaluate(async (version) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open("sovngarde");
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const transaction = db.transaction("roadmaps", "readwrite");
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
          transaction.objectStore("roadmaps").put({
            schemaVersion: version,
            id: "000000000001",
            title: "Signals and systems",
            theme: "frost",
            tags: [],
            settings: { lockMode: "strict", showLabels: "auto" },
            constellationOrder: [],
            galaxyLayout: {},
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          });
        });
      } finally {
        db.close();
      }
    }, schemaVersion);

  await writeRoadmap(1);
  await page.reload();
  await expect(
    page.getByRole("link", { name: "Signals and systems", exact: true }),
  ).toBeVisible();

  await writeRoadmap(2);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(
    "Update Sovngarde to read this library.",
  );
});
