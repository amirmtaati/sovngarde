import { expect, type Page, test } from "@playwright/test";
import { previewBundle } from "../../src/app/dev/graph/preview-data";
import type { RoadmapBundle } from "../../src/lib/schema/bundles";

async function installRoadmap(page: Page, bundle: RoadmapBundle) {
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Your sky is empty.");
  await page.evaluate(async (data) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("sovngarde");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const names = [
          "roadmaps",
          "constellations",
          "nodes",
          "edges",
          "progress",
        ];
        const transaction = database.transaction(names, "readwrite");
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.objectStore("roadmaps").put(data.roadmap);
        for (const [table, records] of Object.entries(data)) {
          if (table === "roadmap" || !Array.isArray(records)) continue;
          for (const record of records)
            transaction.objectStore(table).put(record);
        }
      });
    } finally {
      database.close();
    }
  }, bundle);
}

test("pans and zooms the SVG scene and moves its viewport through the minimap", async ({
  page,
}) => {
  await page.goto("/dev/graph");
  const surface = page.getByRole("application");
  const layer = page.locator("[data-camera-world]");
  const overview = page.getByRole("button", { name: /Minimap/ });
  await expect(surface).toHaveAttribute("data-ready", "true");
  await expect(surface).toHaveAttribute("data-zoom", "medium");
  await expect(page.locator("[data-edge-lit=true]")).not.toHaveCount(0);
  await expect(page.locator("[data-edge-lit=false]")).not.toHaveCount(0);
  await expect(
    surface.getByRole("link", { name: /Aliasing, Locked/ }),
  ).toHaveCount(1);

  const initial = await layer.getAttribute("transform");
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(layer).not.toHaveAttribute("transform", initial ?? "");
  const zoomed = await layer.getAttribute("transform");
  const mapBox = await overview.boundingBox();
  if (!mapBox) throw new Error("Missing minimap dimensions.");
  await page.mouse.move(mapBox.x + 30, mapBox.y + 32);
  await page.mouse.down();
  await page.mouse.move(mapBox.x + 120, mapBox.y + 68, { steps: 4 });
  await page.mouse.up();
  await expect(layer).not.toHaveAttribute("transform", zoomed ?? "");

  const beforeDrag = await layer.getAttribute("transform");
  const bounds = await surface.boundingBox();
  if (!bounds) throw new Error("Missing SVG viewport.");
  await page.mouse.move(bounds.x + 56, bounds.y + 88);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 116, bounds.y + 128, { steps: 5 });
  await page.mouse.up();
  await expect(layer).not.toHaveAttribute("transform", beforeDrag ?? "");

  await page.mouse.wheel(0, 1100);
  await expect(surface).toHaveAttribute("data-zoom", "distant");
  await expect(page.getByText("Sampling", { exact: true })).toBeHidden();
  await page.getByRole("button", { name: "Fit" }).click();
  // SVG transform serialization can differ by floating-point roundoff.
  const values = (transform: string | null) =>
    (transform?.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi) ?? []).map(Number);
  const expected = values(initial);
  expect(expected).toHaveLength(3);
  await expect
    .poll(async () => {
      const actual = values(await layer.getAttribute("transform"));
      if (actual.length !== expected.length) return Infinity;
      return Math.max(
        ...actual.map((value, index) =>
          Math.abs(value - (expected[index] ?? Infinity)),
        ),
      );
    })
    .toBeLessThan(1e-6);
});

test("supports keyboard navigation with hit targets at least 44 pixels wide", async ({
  page,
}) => {
  await page.goto("/dev/graph");
  const compass = page.getByRole("application");
  await expect(compass).toHaveAttribute("data-ready", "true");
  const skill = compass.getByRole("link", {
    name: /Continuous Signals, Mastered/,
  });
  const clickArea = await skill.locator("circle").boundingBox();
  expect(clickArea?.width).toBeGreaterThanOrEqual(43.95);
  await skill.focus();
  await expect(skill).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(
    compass.getByRole("link", { name: /System Properties, Available/ }),
  ).toBeFocused();
  await expect(compass).toHaveAttribute("data-zoom", "detail");
  await page.keyboard.press("0");
  await expect(compass).toHaveAttribute("data-zoom", "medium");
});

test("opens the renderer from a roadmap in IndexedDB", async ({ page }) => {
  await installRoadmap(page, previewBundle);
  await page.reload();
  await page.getByRole("link", { name: "Signals and Systems" }).click();
  await page
    .getByRole("link", { name: "Signal Foundations", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Signal Foundations" }),
  ).toBeVisible();
  await expect(page.getByRole("application").getByRole("link")).toHaveCount(11);
});

test("culls offscreen nodes and edges in a 300-node roadmap as the camera zooms", async ({
  page,
}) => {
  const [sampleGroup] = previewBundle.constellations;
  const [sampleNode] = previewBundle.nodes;
  const [sampleEdge] = previewBundle.edges;
  if (!sampleGroup || !sampleNode || !sampleEdge)
    throw new Error("Missing sample records.");

  const id = (index: number) => index.toString().padStart(12, "0");
  const nodes = Array.from({ length: 300 }, (_, index) => ({
    ...sampleNode,
    id: id(index),
    title: `Skill ${index + 1}`,
    x: 180 + (index % 20) * 205,
    y: 160 + Math.floor(index / 20) * 205,
  }));
  const edges = Array.from({ length: 400 }, (_, index) => {
    const from = index < 299 ? index : index - 299;
    return {
      ...sampleEdge,
      id: id(index + 300),
      from: id(from),
      to: id(from + (index < 299 ? 1 : 21)),
    };
  });

  await installRoadmap(page, {
    ...previewBundle,
    nodes,
    edges,
    progress: [],
    constellations: [
      { ...sampleGroup, outline: [], bounds: { w: 4400, h: 3300 } },
    ],
  });
  await page.goto(`/r/${previewBundle.roadmap.id}/${sampleGroup.id}`);
  const surface = page.getByRole("application");
  await expect(surface).toHaveAttribute("data-dense", "true");
  await expect(surface).toHaveAttribute("data-ready", "true");
  const hits = surface.locator("[data-node-hit]");
  const paths = surface.locator(".graph-edge");
  const start = await hits.count();
  const startPaths = await paths.count();
  expect(start).toBeGreaterThan(0);
  expect(startPaths).toBeGreaterThan(0);

  for (let index = 0; index < 5; index++) {
    await page.getByRole("button", { name: "Zoom in" }).click();
  }
  await expect.poll(() => hits.count()).toBeLessThan(start);
  await expect.poll(() => paths.count()).toBeLessThan(startPaths);
  expect(await hits.count()).toBeGreaterThan(0);
});

test("holds to unlock a successor, undoes mastery, and persists progress on reload", async ({
  page,
}) => {
  await installRoadmap(page, previewBundle);
  await page.goto("/r/signalsDemo1/signalsGroup");
  const node = page.locator('[data-node-hit="sig000000002"]');
  const next = page.locator('[data-node-hit="sig000000006"]');
  await expect(page.getByRole("application")).toHaveAttribute(
    "data-ready",
    "true",
  );
  await node.focus();
  await expect(node).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/node=sig000000002/);
  await page.keyboard.press("Space");
  await expect(node).toHaveAttribute("aria-label", /1 of 3|1\/3|rank 1/i);
  async function hold() {
    await node.focus();
    await page.keyboard.down("Space");
    await page.waitForTimeout(650);
    await page.keyboard.up("Space");
  }
  await hold();
  await expect(node).toHaveAttribute("aria-label", /2 of 3|2\/3|rank 2/i);
  await hold();
  await expect(node).toHaveAttribute("aria-label", /Mastered/i);
  await expect(next).toHaveAttribute("aria-label", /Available/i);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(next).toHaveAttribute("aria-label", /Locked/i);
  await page.reload();
  await expect(node).toHaveAttribute("aria-label", /2 of 3|2\/3|rank 2/i);
  await expect(
    page.getByRole("region", {
      name: previewBundle.nodes[2]?.title,
      exact: true,
    }),
  ).toBeVisible();
});

test("previews a skill, charges it by pointer and explains locked skills", async ({
  page,
}) => {
  await page.goto("/dev/graph");
  const node = page.locator('[data-node-hit="sig000000002"]');
  await node.hover();
  await expect(page.getByRole("tooltip")).toBeVisible();
  await page.mouse.down();
  await expect(page.locator(".explore-charge")).toBeVisible();
  await expect(node).toHaveAttribute("aria-label", /rank 2 of 3/);
  await page.mouse.up();
  await expect(
    page.getByRole("button", { name: "Undo", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  const locked = page.locator('[data-node-hit="sig000000006"]');
  await locked.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Hold to advance" }),
  ).toBeDisabled();
  await page
    .getByRole("region", { name: previewBundle.nodes[6]?.title, exact: true })
    .getByRole("button", { name: previewBundle.nodes[2]?.title, exact: true })
    .click();
  await expect(node).toBeFocused();
});

test("deep links open a checklist, save Markdown notes and expose safe links", async ({
  page,
}) => {
  await installRoadmap(page, previewBundle);
  await page.goto("/r/signalsDemo1/signalsGroup?node=sig000000003");
  const panel = page.getByRole("region", {
    name: "System Properties",
    exact: true,
  });
  await panel.getByLabel("Test superposition").check();
  await expect(
    panel.getByRole("button", { name: "In progress", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await panel.locator("summary").click();
  const reference = panel.getByRole("link", { name: /MIT OpenCourseWare/ });
  await expect(reference).toHaveAttribute("target", "_blank");
  await expect(reference).toHaveAttribute(
    "rel",
    "noopener noreferrer nofollow",
  );
  await page
    .context()
    .route("https://ocw.mit.edu/**", (route) =>
      route.fulfill({ body: "Signals" }),
    );
  const popup = page.waitForEvent("popup");
  await reference.click();
  await (await popup).close();
  await panel.getByLabel("Compare time shifts").check();
  await expect(
    panel.getByText("All parts complete", { exact: false }),
  ).toBeVisible();
  await panel
    .getByRole("textbox")
    .fill(
      "**Review** [unsafe](javascript:alert) ![image](https://example.org/a.png)",
    );
  await panel.getByRole("button", { name: "Preview" }).click();
  await expect(panel.locator("strong", { hasText: "Review" })).toBeVisible();
  await expect(panel.locator(".skill-prose a, .skill-prose img")).toHaveCount(
    0,
  );
  await expect(panel.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(panel.getByLabel("Test superposition")).toBeChecked();
  await expect(panel.getByRole("textbox")).toHaveValue(/Review/);
  await panel.getByRole("button", { name: "Mark mastered" }).click();
  await expect(
    panel.getByRole("button", { name: "Mastered", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(page).not.toHaveURL(/node=/);
});
test("mobile sheet snaps through three sizes and walks skills", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/graph?node=sig000000003");
  const handle = page.getByRole("button", { name: "Resize skill panel" });
  const sheet = page.locator(".skill-panel");
  for (const height of [62, 92, 32]) {
    await expect(sheet).toHaveAttribute("data-snap", String(height));
    expect(Math.round((await sheet.boundingBox())?.height ?? 0)).toBeCloseTo(
      (844 * height) / 100,
      0,
    );
    await handle.click();
  }
  await page.getByRole("button", { name: "Next skill" }).click();
  await expect(page).not.toHaveURL(/node=sig000000003/);
});

test("uses the Galaxy map, command palette, and rail to navigate saved skills", async ({
  page,
}) => {
  const bundle = structuredClone(previewBundle);
  const group = bundle.constellations[0];
  if (!group) throw new Error("Missing sample constellation");
  const second = "signalsExtra";
  bundle.constellations.push({ ...group, id: second, title: "Practice Lab" });
  bundle.roadmap.constellationOrder.push(second);
  const target = bundle.nodes.find((node) => node.id === "sig000000003");
  if (!target) throw new Error("Missing sample node");
  target.constellationId = second;
  target.tags = ["systems"];
  await installRoadmap(page, bundle);
  await page.reload();
  await page
    .getByRole("link", { name: "Signals and Systems", exact: true })
    .click();
  const map = page.getByRole("region", { name: "Galaxy" });
  await expect(map.locator(".graph-surface")).toHaveAttribute(
    "data-ready",
    "true",
  );
  await page.setViewportSize({ width: 360, height: 844 });
  await expect(map).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  const camera = map.locator(".graph-surface > g");
  const before = await camera.getAttribute("transform");
  await map.getByRole("button", { name: "Zoom in" }).click();
  await expect(camera).not.toHaveAttribute("transform", before ?? "");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await map
    .getByRole("link", { name: "Signal Foundations", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Signal Foundations", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Breadcrumb" }),
  ).toContainText("Signals and Systems");
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "Search roadmap library" });
  await palette.getByRole("combobox").fill("#systems");
  const skill = palette.getByRole("option", { name: /System Properties/ });
  await expect(skill).toBeVisible();
  await palette.getByRole("combobox").press("Enter");
  await expect(page).toHaveURL(/signalsExtra\?node=sig000000003/);
  const panel = page.getByRole("region", {
    name: "System Properties",
    exact: true,
  });
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await page.keyboard.press("[");
  await expect(
    page.getByRole("heading", { name: "Signal Foundations", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Practice Lab, level/ }).click();
  await expect(
    page.getByRole("heading", { name: "Practice Lab", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Control+k");
  await palette.getByRole("combobox").fill("system properties");
  await expect(skill).toBeVisible();
  await palette.getByRole("combobox").press("Enter");
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(map).toBeVisible();
});

test("creates a named blank roadmap locally and finds it after reload", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create roadmap" }).click();
  const dialog = page.getByRole("dialog", { name: "Create roadmap" });
  await dialog.getByLabel("Roadmap title").fill("Feedback Control");
  await dialog.getByLabel("Subtitle (optional)").fill("Semester project");
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Feedback Control" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Observatory" }).click();
  await expect(page.getByRole("heading", { name: "Sovngarde" })).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("link", { name: "Feedback Control", exact: true }),
  ).toContainText("Semester project");
});
