import { expect, test } from "vitest";
import { previewBundle } from "../../src/app/dev/graph/preview-data";
import { galaxyLayout } from "../../src/lib/graph/galaxy";

test("keeps constellation order and authored spacing while omitting cross-cluster edges", () => {
  const bundle = structuredClone(previewBundle);
  const original = bundle.constellations[0];
  const moved = bundle.nodes[2];
  if (!original || !moved) throw new Error("Missing sample records");
  const second = "signalsExtra";
  bundle.constellations.push({ ...original, id: second });
  bundle.roadmap.constellationOrder = [second, original.id];
  bundle.roadmap.galaxyLayout = {
    [original.id]: { x: 500, y: 100 },
    [second]: { x: -200, y: -50 },
  };
  moved.constellationId = second;
  const { clusters, bounds } = galaxyLayout(bundle);
  const [first, other] = clusters;
  expect(first?.group.id).toBe(second);
  expect(first?.stars).toMatchObject([{ id: moved.id, state: "in_progress" }]);
  expect(first?.edges).toEqual([]);
  expect(
    other?.edges.some(
      ({ from, to }) => from.id === moved.id || to.id === moved.id,
    ),
  ).toBe(false);
  expect((other?.x ?? 0) - (first?.x ?? 0)).toBe(700);
  expect((other?.y ?? 0) - (first?.y ?? 0)).toBe(150);
  expect(bounds.w).toBeGreaterThan(other?.x ?? Infinity);
});

test("lays out populated and empty constellations without Map.groupBy", () => {
  const descriptor = Object.getOwnPropertyDescriptor(Map, "groupBy");
  Object.defineProperty(Map, "groupBy", {
    configurable: true,
    writable: true,
    value: undefined,
  });
  let layout: ReturnType<typeof galaxyLayout>;
  try {
    const bundle = structuredClone(previewBundle);
    const original = bundle.constellations[0];
    if (!original) throw new Error("Missing sample constellation");
    const emptyId = "emptyGroup01";
    bundle.constellations.push({ ...original, id: emptyId });
    bundle.roadmap.constellationOrder.push(emptyId);
    layout = galaxyLayout(bundle);
  } finally {
    if (descriptor) Object.defineProperty(Map, "groupBy", descriptor);
    else Reflect.deleteProperty(Map, "groupBy");
  }
  expect(layout.clusters[0]?.stars).toHaveLength(previewBundle.nodes.length);
  expect(layout.clusters[0]?.edges).toHaveLength(previewBundle.edges.length);
  expect(layout.clusters[1]?.stars).toEqual([]);
  expect(layout.clusters[1]?.edges).toEqual([]);
});
