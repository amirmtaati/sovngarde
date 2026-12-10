import type { RoadmapBundle } from "../schema/bundles";
import type {
  Constellation,
  EffectiveState,
  Point,
  SkillNode,
} from "../schema/records";
import type { WorldRect } from "./camera-geometry";
import {
  constellationProgress,
  effectiveState,
  makeGraphContext,
  nextUp,
  nodeCompletion,
  prerequisiteSatisfied,
  unmetPrereqs,
} from "./progress";
import { analyzeTopology } from "./topology";

export type SceneNode = Pick<
  SkillNode,
  "id" | "x" | "y" | "title" | "tier" | "kind" | "maxRank"
> & {
  state: EffectiveState;
  rank: number;
  unmet: number;
  completion: number;
  parts: number;
  finishedParts: number;
  depth: number;
  labelAbove: boolean;
};

export type SceneEdge = {
  id: string;
  from: SceneNode;
  to: SceneNode;
  kind: "requires" | "recommends";
  lit: boolean;
  bend: Point;
  bounds: WorldRect;
};

export function buildScene(
  bundle: RoadmapBundle,
  constellation: Constellation,
) {
  const local = bundle.nodes.filter(
    (node) => node.constellationId === constellation.id,
  );
  const dense = local.length > 150;
  const graph = makeGraphContext(
    bundle.edges,
    bundle.progress,
    bundle.roadmap.settings.lockMode,
  );
  const global = analyzeTopology(bundle.nodes, bundle.edges);
  const nodes: SceneNode[] = local.map((node) => {
    const progress = graph.progress.get(node.id);
    const finished = new Set(progress?.partsDone);
    const labelAbove = local.some(
      (other) =>
        other.id !== node.id &&
        other.y > node.y &&
        other.y - node.y < 64 &&
        Math.abs(other.x - node.x) <
          35 + (node.title.length + other.title.length) * 2.7,
    );
    return {
      id: node.id,
      x: node.x,
      y: node.y,
      title: node.title,
      tier: node.tier,
      kind: node.kind,
      maxRank: node.maxRank,
      state: effectiveState(node, graph),
      rank: progress?.rank ?? 0,
      unmet: unmetPrereqs(node.id, graph).length,
      completion: nodeCompletion(node, progress),
      parts: node.parts.length,
      finishedParts: node.parts.filter(({ id }) => finished.has(id)).length,
      depth: global.depth.get(node.id) ?? 0,
      labelAbove,
    };
  });

  const byId = new Map(nodes.map((node) => [node.id, node]));
  const edges = bundle.edges.flatMap((edge): SceneEdge[] => {
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    if (!from || !to) return [];
    const bend = {
      x: (from.x + to.x) / 2 - (to.y - from.y) * 0.06,
      y: (from.y + to.y) / 2 + (to.x - from.x) * 0.06,
    };
    return [
      {
        id: edge.id,
        from,
        to,
        kind: edge.kind,
        lit: edge.kind === "requires" && prerequisiteSatisfied(edge, graph),
        bend,
        bounds: {
          left: Math.min(from.x, to.x, bend.x),
          right: Math.max(from.x, to.x, bend.x),
          top: Math.min(from.y, to.y, bend.y),
          bottom: Math.max(from.y, to.y, bend.y),
        },
      },
    ];
  });

  const recommended = nextUp(
    local,
    bundle.edges.filter((e) => byId.has(e.from) && byId.has(e.to)),
    graph,
  );
  const lead =
    (recommended && byId.get(recommended.id)) ??
    global.order
      .map((node) => byId.get(node.id))
      .find((node) => node !== undefined);
  return {
    level: constellationProgress(local, graph.progress).level,
    recommended,
    nodes,
    byId,
    edges,
    lead,
    dense: dense || edges.length > 150,
  };
}

export function guideStars(id: string, w: number, h: number) {
  let seed = 5381;
  for (const char of id)
    seed = (Math.imul(seed, 33) ^ char.charCodeAt(0)) >>> 0;
  function sample() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  }
  return Array.from({ length: 64 }, (_, index) => ({
    index,
    x: sample() * w,
    y: sample() * h,
    r: 0.7 + sample() * 1.3,
  }));
}
