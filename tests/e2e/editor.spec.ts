import { expect, test } from "@playwright/test";

test("authors a constellation, rejects a cycle and persists edits", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create roadmap" }).click();
  await page.getByLabel("Roadmap title").fill("Robotics");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Constellation title").fill("Control");
  await page.getByRole("button", { name: "New constellation" }).click();
  await expect(
    page.getByRole("link", { name: /Control · 0 skills/ }),
  ).toHaveAttribute("aria-disabled", "false");
  await page.getByRole("link", { name: /Control · 0 skills/ }).click();
  await page.getByRole("button", { name: "Add at center" }).click();
  const inspector = page.locator(".editor-inspector");
  await expect(
    inspector.getByRole("heading", { name: "Skill inspector" }),
  ).toBeVisible();
  await inspector.getByLabel("Title", { exact: true }).fill("Sensors");
  await inspector
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await page.getByRole("button", { name: "Add at center" }).click();
  await expect(inspector.getByLabel("Title", { exact: true })).toHaveValue(
    "New skill",
  );
  await inspector.getByLabel("Title", { exact: true }).fill("Feedback");
  await inspector
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  const toolbar = page.getByRole("region", { name: "Editor tools" });
  const skills = page.getByRole("region", { name: "Skills" });
  await toolbar.getByRole("button", { name: "Connect", exact: true }).click();
  await skills.getByRole("button", { name: "Sensors" }).click();
  await skills.getByRole("button", { name: "Feedback" }).click();
  await expect(page.locator(".editor-edge")).toHaveCount(1);
  await skills.getByRole("button", { name: "Feedback" }).click();
  await skills.getByRole("button", { name: "Sensors" }).click();
  await expect(page.locator(".editor-error")).toContainText("cycle");
  await toolbar.getByRole("button", { name: "Select / move" }).click();
  await skills.getByRole("button", { name: "Feedback" }).click();
  await inspector.getByLabel("Part title").fill("Tune PID");
  await inspector.getByRole("button", { name: "Add part" }).click();
  const part = inspector
    .locator(".editor-part")
    .filter({ hasText: "Tune PID" });
  await part.getByLabel("Reference title").fill("Control guide");
  await part.getByLabel("Reference URL").fill("https://example.com/control");
  await part.getByRole("button", { name: "Add reference" }).click();
  await expect(part.getByRole("link", { name: "Control guide" })).toBeVisible();
  await toolbar.getByRole("button", { name: "Undo" }).click();
  await expect(part.getByRole("link", { name: "Control guide" })).toHaveCount(
    0,
  );
  await toolbar.getByRole("button", { name: "Redo" }).click();
  await expect(part.getByRole("link", { name: "Control guide" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Saved");
  const star = page.getByRole("link", { name: "Feedback", exact: true });
  const x = await inspector.getByLabel("Horizontal position").inputValue();
  await star.focus();
  await page.keyboard.press("ArrowRight");
  await expect(inspector.getByLabel("Horizontal position")).not.toHaveValue(x);
  await expect(page.getByRole("status")).toHaveText("Saved");
  const beforeDrag = await inspector
    .getByLabel("Horizontal position")
    .inputValue();
  const box = await star.locator(".editor-star-core").boundingBox();
  if (!box) throw new Error("Missing editor star");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 + 38,
    box.y + box.height / 2 + 12,
    { steps: 4 },
  );
  await page.mouse.up();
  await expect(inspector.getByLabel("Horizontal position")).not.toHaveValue(
    beforeDrag,
  );
  await toolbar.getByRole("button", { name: "Auto-layout" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await page.reload();
  await expect(
    page
      .getByRole("region", { name: "Skills" })
      .getByRole("button", { name: "Sensors" }),
  ).toBeVisible();
  await page
    .getByRole("region", { name: "Skills" })
    .getByRole("button", { name: "Feedback" })
    .click();
  await expect(part.getByRole("link", { name: "Control guide" })).toBeVisible();
  for (const width of [360, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.screenshot({ path: test.info().outputPath("editor-check.png") });
  await page.getByRole("button", { name: "Explore", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Edit", exact: true }),
  ).toBeVisible();
});
