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
  await expect(layer).toHaveAttribute("transform", initial ?? "");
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
  await page.getByRole("link", { name: "Signal Foundations" }).click();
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
  await node.focus();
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
