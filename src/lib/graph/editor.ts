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
  snap = true,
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
      snap,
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

export function connectionIssue(
  nodes: readonly Pick<SkillNode, "id">[],
  edges: readonly Edge[],
  from: string,
  to: string,
  kind: Edge["kind"] = "requires",
) {
  if (from === to) return "A skill cannot connect to itself.";
  if (
    !nodes.some((node) => node.id === from) ||
    !nodes.some((node) => node.id === to)
  )
    return "Choose two existing skills.";
  if (edges.some((edge) => edge.from === from && edge.to === to))
    return "This connection already exists.";
  if (kind === "requires" && wouldCreateCycle(edges, from, to))
    return "This prerequisite would create a cycle.";
  return undefined;
}

export function connectSkills(
  draft: StructureBundle,
  from: string,
  to: string,
  kind: Edge["kind"] = "requires",
  minState: Edge["minState"] = "mastered",
) {
  const issue = connectionIssue(draft.nodes, draft.edges, from, to, kind);
  if (issue) throw new RangeError(issue);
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

/** One shared translation preserves the shape of the selection at world bounds. */
export function selectionTranslation(
  points: readonly Point[],
  anchor: Point,
  delta: Point,
  bounds: { w: number; h: number },
  snap: boolean,
): Point {
  if (!points.length) return { x: 0, y: 0 };
  const clamp = (amount: number, min: number, max: number) =>
    Math.min(max, Math.max(min, amount));
  const snapped = (a: number, d: number) =>
    snap ? Math.round((a + d) / 20) * 20 - a : d;
  return {
    x: clamp(
      snapped(anchor.x, delta.x),
      -Math.min(...points.map((p) => p.x)),
      bounds.w - Math.max(...points.map((p) => p.x)),
    ),
    y: clamp(
      snapped(anchor.y, delta.y),
      -Math.min(...points.map((p) => p.y)),
      bounds.h - Math.max(...points.map((p) => p.y)),
    ),
  };
}

export function translateSkills(
  draft: StructureBundle,
  ids: readonly string[],
  delta: Point,
  snap = false,
  anchorId = ids[0],
) {
  const selected = new Set(ids);
  const nodes = draft.nodes.filter((node) => selected.has(node.id));
  const anchor = nodes.find((node) => node.id === anchorId);
  const group = draft.constellations.find(
    (group) => group.id === anchor?.constellationId,
  );
  if (
    !anchor ||
    !group ||
    nodes.some((node) => node.constellationId !== group.id)
  )
    return;
  const offset = selectionTranslation(nodes, anchor, delta, group.bounds, snap);
  for (const node of nodes) {
    node.x += offset.x;
    node.y += offset.y;
  }
}

export function skillsInRectangle<T extends Point & { id: string }>(
  nodes: readonly T[],
  start: Point,
  end: Point,
) {
  return nodes
    .filter(
      (node) =>
        node.x >= Math.min(start.x, end.x) &&
        node.x <= Math.max(start.x, end.x) &&
        node.y >= Math.min(start.y, end.y) &&
        node.y <= Math.max(start.y, end.y),
    )
    .map((node) => node.id);
}

/** Duplicate structure only, with fresh nested IDs and internal edges. */
export function duplicateSkills(
  draft: StructureBundle,
  ids: readonly string[],
) {
  const selected = new Set(ids);
  const nodes = draft.nodes.filter((node) => selected.has(node.id));
  const copies = new Map<string, string>();
  for (const node of nodes) copies.set(node.id, nanoid(12));
  for (const node of nodes) {
    const id = copies.get(node.id);
    if (!id) continue;
    const cloneReference = (resource: SkillNode["resources"][number]) => ({
      ...resource,
      id: nanoid(12),
    });
    const suffix = " (copy)";
    draft.nodes.push({
      ...node,
      ...tracked(),
      id,
      title: node.title.slice(0, 60 - suffix.length) + suffix,
      tags: [...node.tags],
      resources: node.resources.map(cloneReference),
      parts: node.parts.map((part) => ({
        ...part,
        id: nanoid(12),
        resources: part.resources.map(cloneReference),
      })),
    });
  }
  for (const edge of [...draft.edges]) {
    const from = copies.get(edge.from);
    const to = copies.get(edge.to);
    if (from && to) draft.edges.push({ ...edge, ...tracked(), from, to });
  }
  const duplicated = [...copies.values()];
  const byGroup = new Map<string, string[]>();
  for (const node of draft.nodes) {
    if (!duplicated.includes(node.id)) continue;
    const group = byGroup.get(node.constellationId) ?? [];
    group.push(node.id);
    byGroup.set(node.constellationId, group);
  }
  for (const group of byGroup.values()) {
    // At right/bottom bounds prefer an offset in the opposite direction.
    const first = draft.nodes.find((node) => node.id === group[0]);
    const bounds = draft.constellations.find(
      (item) => item.id === first?.constellationId,
    )?.bounds;
    if (!bounds) continue;
    const members = draft.nodes.filter((node) => group.includes(node.id));
    const dx =
      Math.max(...members.map((node) => node.x)) + 100 <= bounds.w ? 100 : -100;
    const dy =
      Math.max(...members.map((node) => node.y)) + 100 <= bounds.h ? 100 : -100;
    translateSkills(draft, group, { x: dx, y: dy });
  }
  return duplicated;
}

export function moveOrderedItem<T extends { id: string }>(
  items: T[],
  id: string,
  offset: number,
) {
  const index = items.findIndex((item) => item.id === id);
  const to = index + offset;
  if (index < 0 || to < 0 || to >= items.length) return;
  const item = items[index];
  if (!item) return;
  items.splice(index, 1);
  items.splice(to, 0, item);
}

export function updateConnection(
  draft: StructureBundle,
  id: string,
  kind: Edge["kind"],
  minState: Edge["minState"],
) {
  const edge = draft.edges.find((item) => item.id === id);
  if (!edge) return;
  if (
    kind === "requires" &&
    wouldCreateCycle(
      draft.edges.filter((item) => item.id !== id),
      edge.from,
      edge.to,
    )
  )
    throw new RangeError("This prerequisite would create a cycle.");
  edge.kind = kind;
  edge.minState = minState;
}

export function moveConstellation(
  draft: StructureBundle,
  id: string,
  point: Point,
) {
  if (!draft.constellations.some((group) => group.id === id)) return;
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y))
    throw new RangeError("Invalid galaxy position.");
  draft.roadmap.galaxyLayout[id] = { x: point.x, y: point.y };
}

/** Nearest centers on each axis give visual, non-destructive alignment guides. */
export function nearbyAlignment(
  anchor: Point,
  others: readonly Point[],
  tolerance: number,
) {
  let x: Point | undefined;
  let y: Point | undefined;
  for (const point of others) {
    if (
      Math.abs(anchor.x - point.x) <= tolerance &&
      (!x || Math.abs(anchor.y - point.y) < Math.abs(anchor.y - x.y))
    )
      x = point;
    if (
      Math.abs(anchor.y - point.y) <= tolerance &&
      (!y || Math.abs(anchor.x - point.x) < Math.abs(anchor.x - y.x))
    )
      y = point;
  }
  return { x, y };
}
