import { expect, it } from "vitest";
import {
  centerCamera,
  clampCamera,
  cullingRegion,
  fitCamera,
  intersects,
  visibleWorld,
  worldPoint,
  zoomAt,
  zoomBand,
} from "../../src/lib/graph/camera-geometry";
import { buildScene, guideStars } from "../../src/lib/graph/scene";
import { id, progressFor, sampleStructure } from "./fixtures";

it("keeps the cursor anchored under zoom and enforces scale and pan bounds", () => {
  const view = { w: 800, h: 500 };
  const world = { w: 1200, h: 900 };
  const cursor = { x: 617, y: 233 };
  const fitted = fitCamera(
    view,
    [
      { x: 200, y: 200 },
      { x: 920, y: 810 },
    ],
    world,
  );
  const target = zoomAt(fitted, cursor, 5);
  expect(target.k).toBe(3);
  const anchor = worldPoint(fitted, cursor);
  expect(worldPoint(target, cursor).x).toBeCloseTo(anchor.x);
  expect(worldPoint(target, cursor).y).toBeCloseTo(anchor.y);

  const constrained = clampCamera({ k: 1, x: -3300, y: 5000 }, view, world);
  expect(constrained).toEqual({ x: -960, y: 320, k: 1 });
  expect(centerCamera({ x: 200, y: 100 }, 2, view)).toEqual({
    x: 0,
    y: 50,
    k: 2,
  });
  expect(zoomAt(fitted, cursor, 0).k).toBe(0.25);
});

it("quantizes culling bounds outside the visible viewport and picks semantic zoom bands", () => {
  const camera = { x: -120, y: -65, k: 2 };
  const viewport = { w: 480, h: 230 };
  expect(visibleWorld(camera, viewport)).toEqual({
    left: 60,
    top: 32.5,
    right: 300,
    bottom: 147.5,
  });
  expect(cullingRegion(camera, viewport)).toEqual({
    left: 0,
    top: -160,
    right: 480,
    bottom: 320,
  });
  expect(
    intersects(cullingRegion(camera, viewport), {
      left: 490,
      top: 30,
      right: 500,
      bottom: 40,
    }),
  ).toBe(false);
  expect([0.49, 0.5, 1.2, 1.21].map(zoomBand)).toEqual([
    "distant",
    "medium",
    "medium",
    "detail",
  ]);
});

it("derives rendered skill and edge states while respecting prerequisites in other constellations", () => {
  const structure = sampleStructure();
  const [roots, branches] = structure.constellations;
  if (!roots || !branches) throw new Error("Missing test constellations.");
  const bundle = { ...structure, progress: [progressFor(11, "mastered")] };
  const scene = buildScene(bundle, roots);
  expect(scene.nodes.map(({ state }) => state)).toEqual([
    "mastered",
    "available",
  ]);
  expect(scene.edges.map(({ lit }) => lit)).toEqual([true]);
  expect(buildScene(bundle, branches).byId.get(id(13))?.state).toBe("locked");
  expect(buildScene(bundle, branches).edges).toEqual([]);
  expect(guideStars(roots.id, 1000, 800)).toEqual(
    guideStars(roots.id, 1000, 800),
  );
});
