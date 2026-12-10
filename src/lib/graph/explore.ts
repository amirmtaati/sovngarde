import type { RoadmapBundle } from "../schema/bundles";
import type { NodeProgress } from "../schema/records";
import { effectiveState, makeGraphContext } from "./progress";

export type ProgressEdit = {
  nodeId: string;
  before?: NodeProgress;
  after: NodeProgress;
  unlocked: string[];
  override: boolean;
};

export function advanceSkill(
  bundle: RoadmapBundle,
  nodeId: string,
): ProgressEdit | undefined {
  const node = bundle.nodes.find((n) => n.id === nodeId);
  if (!node) return;
  const mode = bundle.roadmap.settings.lockMode;
  const context = makeGraphContext(bundle.edges, bundle.progress, mode);
  const state = effectiveState(node, context);
  if (state === "mastered" || (state === "locked" && mode === "strict")) return;
  const before = context.progress.get(nodeId);
  const now = new Date(
    Math.max(Date.now(), Date.parse(before?.updatedAt ?? "") + 1 || 0),
  ).toISOString();
  const rank =
    node.maxRank === 1 && state !== "in_progress"
      ? 0
      : Math.min(node.maxRank, (before?.rank ?? 0) + 1);
  const after: NodeProgress = {
    schemaVersion: 1,
    roadmapId: bundle.roadmap.id,
    nodeId,
    partsDone: [],
    ...before,
    rank,
    status: rank === node.maxRank ? "mastered" : "in_progress",
    startedAt: before?.startedAt ?? now,
    masteredAt: rank === node.maxRank ? now : undefined,
    updatedAt: now,
  };
  const next = {
    ...context,
    progress: new Map(context.progress).set(nodeId, after),
  };
  const unlocked = bundle.nodes
    .filter(
      (n) =>
        effectiveState(n, context) === "locked" &&
        effectiveState(n, next) === "available",
    )
    .map((n) => n.id);
  return { nodeId, before, after, unlocked, override: state === "locked" };
}

export function tierIndex(level: number) {
  if (level >= 100) return 4;
  if (level >= 75) return 3;
  if (level >= 50) return 2;
  if (level >= 25) return 1;
  return 0;
}
