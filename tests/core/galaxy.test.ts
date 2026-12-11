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
