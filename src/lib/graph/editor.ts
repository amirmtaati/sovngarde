import { nanoid } from "nanoid";
import type { StructureBundle } from "../schema/bundles";
import {
  type Edge,
  type Point,
  type SkillNode,
  schemaVersion,
} from "../schema/records";
import { layoutConstellation } from "./layout";
import { wouldCreateCycle } from "./topology";

const tracked = () => ({
  id: nanoid(12),
  schemaVersion: schemaVersion as typeof schemaVersion,
  updatedAt: new Date().toISOString(),
});

export function addConstellation(draft: StructureBundle, title: string) {
  const group = {
    ...tracked(),
    roadmapId: draft.roadmap.id,
    title,
    outline: [],
    bounds: { w: 2000, h: 1200 },
  };
  draft.constellations.push(group);
  draft.roadmap.constellationOrder.push(group.id);
  return group.id;
}

export function removeSkills(draft: StructureBundle, ids: string[]) {
  const removed = new Set(ids);
  draft.nodes = draft.nodes.filter((node) => !removed.has(node.id));
  draft.edges = draft.edges.filter(
    (edge) => !removed.has(edge.from) && !removed.has(edge.to),
  );
}

export function removeConstellation(draft: StructureBundle, id: string) {
  removeSkills(
    draft,
    draft.nodes
      .filter((node) => node.constellationId === id)
      .map((node) => node.id),
  );
  draft.constellations = draft.constellations.filter(
    (group) => group.id !== id,
  );
  draft.roadmap.constellationOrder = draft.roadmap.constellationOrder.filter(
    (key) => key !== id,
  );
  delete draft.roadmap.galaxyLayout[id];
}

export function constrainPoint(
  point: Point,
  bounds: { w: number; h: number },
  snap = false,
): Point {
  const coordinate = (value: number, max: number) =>
    Math.min(max, Math.max(0, snap ? Math.round(value / 20) * 20 : value));
  return { x: coordinate(point.x, bounds.w), y: coordinate(point.y, bounds.h) };
}

export function nextSkillPosition(
  nodes: readonly SkillNode[],
  bounds: { w: number; h: number },
): Point {
  const center = { x: bounds.w / 2, y: bounds.h / 2 };
  for (let i = 0; i < 500; i++) {
    const radius = 115 * Math.sqrt(i);
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    const point = constrainPoint(
      {
        x: center.x + radius * Math.cos(angle),
        y: center.y + radius * Math.sin(angle),
      },
      bounds,
      true,
    );
    if (
      nodes.every(
        (node) => Math.hypot(node.x - point.x, node.y - point.y) >= 90,
      )
    )
      return point;
  }
  return center;
}

export function addSkill(
  draft: StructureBundle,
  constellationId: string,
  title: string,
  point?: Point,
) {
  const group = draft.constellations.find(
    (group) => group.id === constellationId,
  );
  if (!group) throw new RangeError("Unknown constellation.");
  const node: SkillNode = {
    ...tracked(),
    constellationId,
    title,
    kind: "skill",
    tier: 1,
    maxRank: 1,
    weight: 1,
    tags: [],
    parts: [],
    resources: [],
    ...constrainPoint(
      point ??
        nextSkillPosition(
          draft.nodes.filter(
            (node) => node.constellationId === constellationId,
          ),
          group.bounds,
        ),
      group.bounds,
      true,
    ),
  };
  draft.nodes.push(node);
  return node.id;
}

export function moveSkill(
  draft: StructureBundle,
  id: string,
  point: Point,
  snap = true,
) {
  const node = draft.nodes.find((node) => node.id === id);
  const group = draft.constellations.find(
    (group) => group.id === node?.constellationId,
  );
  if (!node || !group) throw new RangeError("Unknown skill.");
  Object.assign(node, constrainPoint(point, group.bounds, snap));
}

export function connectSkills(
  draft: StructureBundle,
  from: string,
  to: string,
  kind: Edge["kind"] = "requires",
  minState: Edge["minState"] = "mastered",
) {
  if (from === to) throw new RangeError("A skill cannot connect to itself.");
  if (
    !draft.nodes.some((node) => node.id === from) ||
    !draft.nodes.some((node) => node.id === to)
  )
    throw new RangeError("Choose two existing skills.");
  if (draft.edges.some((edge) => edge.from === from && edge.to === to))
    throw new RangeError("This connection already exists.");
  if (kind === "requires" && wouldCreateCycle(draft.edges, from, to))
    throw new RangeError("This prerequisite would create a cycle.");
  draft.edges.push({
    ...tracked(),
    roadmapId: draft.roadmap.id,
    from,
    to,
    kind,
    minState,
  });
}

export function autoLayout(draft: StructureBundle, id: string) {
  const group = draft.constellations.find((group) => group.id === id);
  if (!group) throw new RangeError("Unknown constellation.");
  const nodes = draft.nodes.filter((node) => node.constellationId === id);
  const result = layoutConstellation(nodes, draft.edges, group.bounds, id);
  group.bounds = result.bounds;
  for (const node of nodes) Object.assign(node, result.positions.get(node.id));
}
