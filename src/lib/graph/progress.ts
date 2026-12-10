import type {
  Edge,
  EffectiveState,
  LockMode,
  NodeProgress,
  SkillNode,
} from "../schema/records";
import { analyzeTopology, compareNodes, indexDependencies } from "./topology";

type GraphContext = {
  lockMode: LockMode;
  prerequisites: ReadonlyMap<string, readonly Edge[]>;
  progress: ReadonlyMap<string, NodeProgress>;
};

export function makeGraphContext(
  edges: readonly Edge[],
  progress: readonly NodeProgress[],
  lockMode: LockMode,
): GraphContext {
  return {
    lockMode,
    prerequisites: indexDependencies(edges, "to"),
    progress: new Map(progress.map((item) => [item.nodeId, item])),
  };
}

export function prerequisiteSatisfied(edge: Edge, ctx: GraphContext) {
  const status = ctx.progress.get(edge.from)?.status;
  return (
    status === "mastered" ||
    (edge.minState === "in_progress" && status === "in_progress")
  );
}

export function unmetPrereqs(nodeId: string, ctx: GraphContext) {
  return (ctx.prerequisites.get(nodeId) ?? []).filter(
    (edge) => !prerequisiteSatisfied(edge, ctx),
  );
}

export function effectiveState(
  node: Pick<SkillNode, "id">,
  ctx: GraphContext,
): EffectiveState {
  const status = ctx.progress.get(node.id)?.status;
  if (status === "mastered" || status === "in_progress") return status;
  return ctx.lockMode === "free" || !unmetPrereqs(node.id, ctx).length
    ? "available"
    : "locked";
}

export function nodeCompletion(node: SkillNode, progress?: NodeProgress) {
  if (progress?.status === "mastered") return 1;
  if (progress?.status !== "in_progress") return 0;
  const partsDone = new Set(progress.partsDone);
  const completed = node.parts.filter((part) => partsDone.has(part.id)).length;
  return Math.min(
    0.9,
    Math.max(
      progress.rank / node.maxRank,
      completed / (node.parts.length || 1),
    ),
  );
}

function aggregate(
  nodes: readonly SkillNode[],
  progress: GraphContext["progress"],
) {
  const scale = nodes.reduce(
    (highest, node) => Math.max(highest, node.weight),
    0,
  );
  let total = 0;
  let weighted = 0;
  let allMastered = nodes.length > 0;
  for (const node of nodes) {
    const completion = nodeCompletion(node, progress.get(node.id));
    const weight = node.weight / scale;
    weighted += weight * completion;
    total += weight;
    allMastered &&= completion === 1;
  }
  const percent = total ? weighted / total : 0;
  return {
    percent,
    level: allMastered ? 100 : Math.min(99, Math.floor(percent * 100)),
  };
}

export const constellationProgress = aggregate;
export const roadmapProgress = aggregate;

export function nextUp(
  nodes: readonly SkillNode[],
  edges: readonly Edge[],
  ctx: GraphContext,
) {
  const { outgoing, rootDistance } = analyzeTopology(nodes, edges);
  let best: SkillNode | undefined;
  let bestScore = -Infinity;
  for (const node of nodes) {
    if (effectiveState(node, ctx) !== "available") continue;
    const score =
      node.weight * 10 +
      (outgoing.get(node.id)?.length ?? 0) * 2 -
      (rootDistance.get(node.id) ?? 0);
    const tieBreak =
      best &&
      (node.title.localeCompare(best.title, "en") || compareNodes(node, best));
    if (
      !best ||
      score > bestScore ||
      (score === bestScore && tieBreak && tieBreak < 0)
    ) {
      best = node;
      bestScore = score;
    }
  }
  return best;
}
