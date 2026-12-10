import { expect, test } from "@playwright/test";

test("applies theme colors from the keyboard", async ({ page }) => {
  await page.goto("/");
  const heading = page.getByRole("heading", { name: "Constellate" });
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
