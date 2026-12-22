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

test("marquee selection, group duplication, direct edge editing and inline star placement", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create roadmap" }).click();
  await page.getByLabel("Roadmap title").fill("Graph tools");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Constellation title").fill("Graph");
  await page.getByRole("button", { name: "New constellation" }).click();
  await page.getByRole("link", { name: /Graph · 0 skills/ }).click();
  const toolbar = page.getByRole("region", { name: "Editor tools" });
  const skills = page.getByRole("region", { name: "Skills" });
  const graph = page.locator(".editor-surface");
  const inspector = page.locator(".editor-inspector");
  async function place(title: string, fx: number, fy: number) {
    await toolbar
      .getByRole("button", { name: "Add star", exact: true })
      .click();
    const box = await graph.boundingBox();
    if (!box) throw new Error("Missing graph");
    await graph.click({ position: { x: box.width * fx, y: box.height * fy } });
    await page.getByLabel("Star name").fill(title);
    await page.getByRole("button", { name: "Place star", exact: true }).click();
    await expect(
      skills.getByRole("button", { name: title, exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("status")).toHaveText("Saved");
  }
  await place("Root", 0.35, 0.67);
  await place("Branch", 0.65, 0.33);
  await skills.getByRole("button", { name: "Root", exact: true }).click();
  const root = graph
    .locator(".editor-node")
    .filter({ has: page.getByRole("link", { name: "Root", exact: true }) });
  const handle = root.locator(".editor-handle-circle");
  const handleBox = await handle.boundingBox();
  const branch = graph.getByRole("link", { name: "Branch", exact: true });
  const branchBox = await branch.locator(".editor-star-core").boundingBox();
  if (!handleBox || !branchBox) throw new Error("Missing connection targets");
  await page.mouse.move(
    handleBox.x + handleBox.width / 2,
    handleBox.y + handleBox.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    branchBox.x + branchBox.width / 2,
    branchBox.y + branchBox.height / 2,
    { steps: 10 },
  );
  await expect(page.locator(".editor-ghost-edge")).toBeVisible();
  await page.mouse.up();
  await expect(page.locator(".editor-edge")).toHaveCount(1);
  await expect(page.getByRole("status")).toHaveText("Saved");
  await graph
    .getByRole("link", { name: "Connection: Root → Branch", exact: true })
    .click();
  await inspector
    .getByRole("combobox", { name: "Kind", exact: true })
    .selectOption("recommends");
  await inspector.getByLabel("Required state").selectOption("in_progress");
  await inspector
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(page.locator(".editor-edge")).toHaveAttribute(
    "data-kind",
    "recommends",
  );
  await expect(page.getByRole("status")).toHaveText("Saved");
  const canvas = await graph.boundingBox();
  if (!canvas) throw new Error("Missing canvas");
  await page.mouse.move(
    canvas.x + canvas.width * 0.12,
    canvas.y + canvas.height * 0.15,
  );
  await page.mouse.down();
  await page.mouse.move(
    canvas.x + canvas.width * 0.88,
    canvas.y + canvas.height * 0.85,
    { steps: 8 },
  );
  await page.mouse.up();
  await expect(
    inspector.getByRole("heading", { name: "2 skills selected" }),
  ).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("multi-selection.png"),
  });
  const rootBefore = await graph
    .getByRole("link", { name: "Root", exact: true })
    .locator(".editor-star-core")
    .boundingBox();
  if (!rootBefore) throw new Error("Missing root");
  await page.mouse.move(
    rootBefore.x + rootBefore.width / 2,
    rootBefore.y + rootBefore.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    rootBefore.x + rootBefore.width / 2 + 30,
    rootBefore.y + rootBefore.height / 2 + 20,
    { steps: 4 },
  );
  await page.mouse.up();
  await expect(page.getByRole("status")).toHaveText("Saved");
  const rootAfter = await graph
    .getByRole("link", { name: "Root", exact: true })
    .locator(".editor-star-core")
    .boundingBox();
  expect(rootAfter?.x).toBeGreaterThan(rootBefore.x);
  await toolbar.getByRole("button", { name: "Duplicate", exact: true }).click();
  await expect(
    skills.getByRole("button", { name: "Root (copy)", exact: true }),
  ).toBeVisible();
  await expect(
    skills.getByRole("button", { name: "Branch (copy)", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".editor-edge")).toHaveCount(2);
  await expect(page.getByRole("status")).toHaveText("Saved");
  await toolbar.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(
    skills.getByRole("button", { name: "Root (copy)", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator(".editor-edge")).toHaveCount(1);
  await expect(page.getByRole("status")).toHaveText("Saved");
  await branch.focus();
  await page.keyboard.press("Shift+Enter");
  await expect(page.getByLabel("Star name")).toBeFocused();
  await page.getByLabel("Star name").fill("Renamed branch");
  await page.getByRole("button", { name: "Rename star", exact: true }).click();
  await expect(
    skills.getByRole("button", { name: "Renamed branch" }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await page.reload();
  await expect(
    skills.getByRole("button", { name: "Renamed branch" }),
  ).toBeVisible();
  await expect(page.locator(".editor-edge")).toHaveAttribute(
    "data-kind",
    "recommends",
  );
  await page.screenshot({
    path: test.info().outputPath("advanced-editor.png"),
  });
});

test("galaxy positions, settings, outline and complete reference properties persist", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create roadmap" }).click();
  await page.getByLabel("Roadmap title").fill("Authoring");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  for (const name of ["First", "Second"]) {
    await page.getByLabel("Constellation title", { exact: true }).fill(name);
    await page.getByRole("button", { name: "New constellation" }).click();
    await expect(
      page.getByRole("link", { name: new RegExp(`${name} · 0 skills`) }),
    ).toHaveAttribute("aria-disabled", "false");
  }
  const map = page.locator(".editor-galaxy-map");
  const first = map.getByRole("link", { name: "First", exact: true });
  const box = await first.locator(".editor-cluster-target").boundingBox();
  if (!box) throw new Error("Missing constellation");
  const firstSection = page
    .locator(".editor-inspector .editor-subsection")
    .filter({ has: page.getByRole("link", { name: /First · 0 skills/ }) });
  const x = await firstSection.getByLabel("Horizontal position").inputValue();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 + 45,
    box.y + box.height / 2 + 20,
    { steps: 5 },
  );
  await page.mouse.up();
  await expect(firstSection.getByLabel("Horizontal position")).not.toHaveValue(
    x,
  );
  await expect(page.getByRole("status")).toHaveText("Saved");
  await page
    .getByRole("button", { name: "Roadmap settings", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Subtitle").fill("A custom plan");
  await dialog.getByLabel("Description").fill("Learn one star at a time.");
  await dialog.getByLabel("Switch theme").selectOption("verdant");
  await dialog
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(page.locator(".sky-shell")).toHaveAttribute(
    "data-theme",
    "verdant",
  );
  await expect(
    dialog.getByRole("button", { name: "Save changes", exact: true }),
  ).toBeEnabled();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: /First · 0 skills/ }).click();
  await expect(
    page.getByRole("heading", { name: "First", exact: true }),
  ).toBeVisible();
  await page
    .locator(".editor-header")
    .getByRole("button", { name: "Constellation settings", exact: true })
    .click();
  await dialog.getByLabel("World width").fill("1800");
  await dialog
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(
    dialog.getByRole("button", { name: "Save changes", exact: true }),
  ).toBeEnabled();
  await dialog
    .getByRole("button", { name: "Draw outline", exact: true })
    .click();
  const graph = page.locator(".editor-surface");
  const canvas = await graph.boundingBox();
  if (!canvas) throw new Error("Missing canvas");
  await graph.click({
    position: { x: canvas.width * 0.25, y: canvas.height * 0.6 },
  });
  await graph.click({
    position: { x: canvas.width * 0.55, y: canvas.height * 0.3 },
  });
  await graph.click({
    position: { x: canvas.width * 0.75, y: canvas.height * 0.65 },
  });
  await page.getByRole("button", { name: "Finish outline" }).click();
  await expect(page.locator(".editor-outline")).toBeVisible();
  await page.getByRole("button", { name: "Add at center" }).click();
  const inspector = page.locator(".editor-inspector");
  await inspector.getByLabel("Title", { exact: true }).fill("One");
  await inspector
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  for (const title of ["Read", "Practice"]) {
    await inspector
      .getByLabel("Part title", { exact: true })
      .last()
      .fill(title);
    await inspector
      .getByRole("button", { name: "Add part", exact: true })
      .click();
    await expect(
      inspector.locator(".editor-part").filter({
        has: page.getByRole("heading", { name: title, exact: true }),
      }),
    ).toBeVisible();
  }
  await inspector.getByRole("button", { name: "Move up: Practice" }).click();
  await expect(inspector.locator(".editor-part h4").first()).toHaveText(
    "Practice",
  );
  const practice = inspector.locator(".editor-part").filter({
    has: page.getByRole("heading", { name: "Practice", exact: true }),
  });
  for (const title of ["Guide", "Video"]) {
    await practice.getByLabel("Reference title").fill(title);
    await practice.getByLabel("Reference URL").fill("https://example.com");
    await practice.getByRole("button", { name: "Add reference" }).click();
    await expect(
      practice.getByRole("link", { name: title, exact: true }),
    ).toBeVisible();
  }
  const video = practice.locator(".editor-reference-row").filter({
    has: page.getByRole("link", { name: "Video", exact: true }),
  });
  await video
    .getByRole("button", { name: "Reorder Video; use Alt+Up or Alt+Down" })
    .focus();
  await page.keyboard.press("Alt+ArrowUp");
  await expect(
    practice.locator(".editor-reference-row").first().getByRole("link"),
  ).toHaveText("Video");
  await expect(page.getByRole("status")).toHaveText("Saved");
  await video.getByRole("button", { name: "Edit reference" }).click();
  await video.getByLabel("Resource type").selectOption("video");
  await video.getByLabel("Author").fill("Author");
  await video.getByLabel("Minutes").fill("15");
  await video.getByLabel("Free resource").check();
  await video.getByLabel("Primary reference").check();
  await video.getByLabel("Note").fill("Introductory video");
  await video
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(practice.getByRole("link", { name: "★ Video" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await page.reload();
  await expect(page.locator(".editor-outline")).toBeVisible();
  await page
    .getByRole("region", { name: "Skills" })
    .getByRole("button", { name: "One", exact: true })
    .click();
  await expect(inspector.locator(".editor-part h4").first()).toHaveText(
    "Practice",
  );
  await expect(practice.getByRole("link", { name: "★ Video" })).toBeVisible();
  await practice
    .locator(".editor-reference-row")
    .filter({ has: page.getByRole("link", { name: "★ Video" }) })
    .getByRole("button", { name: "Edit reference" })
    .click();
  await expect(practice.getByLabel("Author")).toHaveValue("Author");
  await expect(practice.getByLabel("Minutes")).toHaveValue("15");
  await expect(practice.getByLabel("Primary reference")).toBeChecked();
  await expect(page.locator(".sky-shell")).toHaveAttribute(
    "data-theme",
    "verdant",
  );
});
