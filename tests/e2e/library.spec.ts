import { expect, test } from "@playwright/test";

test("previews a template, adds it, renames, duplicates and confirms deletion", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Browse templates" }).click();
  await page.getByRole("link", { name: /Blank/ }).click();
  await expect(page.getByRole("heading", { name: "Blank" })).toBeVisible();
  await page.getByRole("button", { name: "Add to my library" }).click();
  await expect(page.getByRole("heading", { name: "Blank" })).toBeVisible();
  await expect(page).toHaveURL(/\/r\//);
  await page.getByRole("link", { name: "Observatory" }).click();
  await page.getByRole("button", { name: "Manage Blank", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Rename" }).click();
  await expect(dialog.getByLabel("Roadmap title")).toBeFocused();
  await dialog.getByLabel("Roadmap title").fill("Learning Plan");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("link", { name: "Learning Plan", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Manage Learning Plan", exact: true })
    .click();
  await dialog.getByRole("button", { name: "Duplicate" }).click();
  await dialog.getByRole("button", { name: "Duplicate" }).click();
  await expect(
    page.getByRole("link", { name: "Learning Plan (copy)", exact: true }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "Manage Learning Plan (copy)", exact: true })
    .click();
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await dialog.getByRole("button", { name: "Delete" }).click();
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(
    page.getByRole("link", { name: "Learning Plan (copy)", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Learning Plan", exact: true }),
  ).toBeVisible();
});
