import { describe, expect, it } from "vitest";
import { layoutConstellation } from "../../src/lib/graph/layout";
import { parseOutline } from "../../src/lib/graph/outline";
import {
  constellationProgress,
  effectiveState,
  makeGraphContext,
  nextUp,
  roadmapProgress,
  unmetPrereqs,
} from "../../src/lib/graph/progress";
import { detectResourceType } from "../../src/lib/graph/resource-type";
import { spatialNeighbor } from "../../src/lib/graph/spatial-navigation";
import {
  findCycle,
  topologicalOrder,
  wouldCreateCycle,
} from "../../src/lib/graph/topology";
import { id, progressFor, requires, sampleStructure } from "./fixtures";

describe("prerequisites and progress", () => {
  it("uses cross-constellation prerequisites, ignores recommendations and preserves started state", () => {
    const { nodes, edges } = sampleStructure();
    const [dependency] = edges;
    if (!dependency) throw new Error("Missing test dependency.");
    const fixtureEdges = [
      { ...dependency, minState: "in_progress" as const },
      ...edges.slice(1),
      { ...requires(13, 11), kind: "recommends" as const },
    ];
    const ctx = makeGraphContext(
      fixtureEdges,
      [progressFor(11, "in_progress")],
      "strict",
    );
    expect(nodes.map((node) => effectiveState(node, ctx))).toEqual([
      "in_progress",
      "available",
      "locked",
    ]);
    expect(unmetPrereqs(id(13), ctx)).toEqual([edges[1]]);
    const changed = makeGraphContext(
      fixtureEdges,
      [progressFor(12, "in_progress")],
      "soft",
    );
    expect(effectiveState({ id: id(12) }, changed)).toBe("in_progress");
    expect(unmetPrereqs(id(12), changed)).toHaveLength(1);
    expect(
      effectiveState({ id: id(12) }, makeGraphContext(edges, [], "free")),
    ).toBe("available");
  });

  it("weights completion and suggests an available skill", () => {
    const { nodes, edges } = sampleStructure();
    const ctx = makeGraphContext(
      edges,
      [{ ...progressFor(11, "in_progress"), partsDone: [id(20)] }],
      "strict",
    );
    expect(
      constellationProgress(nodes.slice(0, 2), ctx.progress).percent,
    ).toBeCloseTo(0.3);
    expect(roadmapProgress(nodes, ctx.progress)).toEqual({
      level: 22,
      percent: 0.225,
    });
    expect(
      nextUp(nodes, edges, makeGraphContext(edges, [], "strict"))?.id,
    ).toBe(id(11));
    const mastered = makeGraphContext(
      edges,
      nodes.map((_, index) => progressFor(11 + index, "mastered")),
      "strict",
    );
    expect(roadmapProgress(nodes, mastered.progress)).toEqual({
      level: 100,
      percent: 1,
    });
    expect(nextUp(nodes, edges, mastered)).toBeUndefined();
  });

  it("finds the offending cycle and produces a stable topological order", () => {
    const { edges, nodes } = sampleStructure();
    expect(wouldCreateCycle(edges, id(13), id(11))).toBe(true);
    expect(wouldCreateCycle(edges, id(11), id(13))).toBe(false);
    expect(findCycle([...edges, requires(13, 11)])).toEqual([
      id(11),
      id(12),
      id(13),
      id(11),
    ]);
    expect(
      topologicalOrder([...nodes].reverse(), edges).map(({ id }) => id),
    ).toEqual([id(11), id(12), id(13)]);
  });

  it("keeps all seeded DAGs acyclic and unlocking monotonic through successive masteries", () => {
    let seed = 1153;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    for (let trial = 0; trial < 30; trial++) {
      const graph = [];
      for (let from = 1; from <= 8; from++) {
        for (let to = from + 1; to <= 8; to++) {
          if (random() < 0.35) graph.push(requires(from, to));
          expect(wouldCreateCycle(graph, id(from), id(to))).toBe(false);
        }
      }
      expect(findCycle(graph)).toBeUndefined();
      const mastery = [];
      const unlocked = new Set<number>();
      for (let step = 1; step <= 8; step++) {
        mastery.push(progressFor(step, "mastered"));
        const ctx = makeGraphContext(graph, mastery, "strict");
        for (let node = 1; node <= 8; node++) {
          const state = effectiveState({ id: id(node) }, ctx);
          if (unlocked.has(node)) expect(state).not.toBe("locked");
          if (state !== "locked") unlocked.add(node);
        }
      }
    }
  });
});

it("lays out roots below dependents with stable seeded spacing", () => {
  const { nodes, edges } = sampleStructure();
  const bounds = { w: 240, h: 240 };
  const { positions, bounds: expanded } = layoutConstellation(
    nodes,
    edges,
    bounds,
    "demo",
  );
  expect(layoutConstellation(nodes, edges, bounds, "demo").positions).toEqual(
    positions,
  );
  const a = positions.get(id(11));
  const b = positions.get(id(12));
  if (!a || !b) throw new Error("Missing layout points.");
  expect(a.y - b.y).toBeGreaterThanOrEqual(90);
  expect(expanded.h).toBeGreaterThan(bounds.h);
  for (const point of positions.values()) {
    expect(point.x).toBeGreaterThan(0);
    expect(point.y).toBeGreaterThan(0);
    expect(point.x).toBeLessThan(expanded.w);
    expect(point.y).toBeLessThan(expanded.h);
  }
  expect(
    spatialNeighbor({ ...a, id: id(11) }, [{ ...b, id: id(12) }], "up")?.id,
  ).toBe(id(12));
  expect(
    spatialNeighbor({ ...a, id: id(11) }, [{ ...b, id: id(12) }], "down"),
  ).toBeUndefined();
});

it("parses outline hierarchy, metadata and references and reports malformed lines", () => {
  const outline = parseOutline(
    [
      "- Control",
      "  - [Feedback](https://ocw.mit.edu/) {tier:3} {rank:2}",
      "    - PID [link: https://docs.python.org/3/] {hours:4}",
      "  - State space {tier:9}",
      "Not a bullet",
      "- Bad link [link: javascript:alert(1)]",
    ].join("\n"),
  );
  expect(outline.constellations[0]).toEqual({ key: 1, title: "Control" });
  expect(outline.nodes[0]).toMatchObject({
    title: "Feedback",
    tier: 3,
    maxRank: 2,
    resources: [{ type: "course" }],
  });
  expect(outline.nodes[1]).toMatchObject({
    title: "PID",
    estimateHours: 4,
    resources: [{ type: "docs" }],
  });
  expect(outline.edges).toEqual([{ from: 2, to: 3, kind: "requires" }]);
  expect(outline.errors.map(({ line }) => line)).toEqual([4, 5, 6]);
  expect(
    parseOutline("- A\n  - B", { singleConstellationTitle: "One" }).edges,
  ).toHaveLength(1);
  expect(detectResourceType("https://github.com.evil.example/repo")).toBe(
    "other",
  );
});
