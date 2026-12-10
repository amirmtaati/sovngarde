import { structureBundleSchema } from "../../src/lib/schema/bundles";
import type { Edge, NodeProgress } from "../../src/lib/schema/records";

export const date = "2026-01-01T00:00:00.000Z";
export const later = "2026-01-02T00:00:00.000Z";
export const id = (number: number) => String(number).padStart(12, "0");
const tracked = { schemaVersion: 1 as const, updatedAt: date };

export const requires = (
  from: number,
  to: number,
  key = from * 100 + to,
): Edge => ({
  ...tracked,
  id: id(key),
  roadmapId: id(1),
  from: id(from),
  to: id(to),
  kind: "requires",
  minState: "mastered",
});

export function progressFor(
  node: number,
  status: NodeProgress["status"],
): NodeProgress {
  return {
    ...tracked,
    roadmapId: id(1),
    nodeId: id(node),
    status,
    rank: 0,
    partsDone: [],
  };
}

export function sampleStructure() {
  const part = { id: id(20), title: "Practice", resources: [] };
  const makeNode = (number: number, title: string, group: number) => ({
    ...tracked,
    id: id(number),
    constellationId: id(group),
    title,
    kind: "skill",
    tier: 1,
    maxRank: 3,
    weight: number === 12 ? 2 : 1,
    x: number * 10,
    y: 170,
    parts: number === 11 ? [part] : [],
  });
  return structureBundleSchema.parse({
    roadmap: {
      ...tracked,
      id: id(1),
      title: "Sovngarde basics",
      createdAt: date,
      theme: "frost",
      settings: { lockMode: "strict", showLabels: "auto" },
      constellationOrder: [id(2), id(3)],
      galaxyLayout: { [id(2)]: { x: 1, y: 2 } },
    },
    constellations: [
      { ...tracked, id: id(2), roadmapId: id(1), title: "Roots" },
      { ...tracked, id: id(3), roadmapId: id(1), title: "Branches" },
    ],
    nodes: [
      makeNode(11, "Alpha", 2),
      makeNode(12, "Beta", 2),
      makeNode(13, "Gamma", 3),
    ],
    edges: [requires(11, 12), requires(12, 13)],
  });
}
