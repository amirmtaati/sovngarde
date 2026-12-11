import type { RoadmapBundle } from "../schema/bundles";
import type { NodeProgress, NodeStatus } from "../schema/records";
import { effectiveState, makeGraphContext } from "./progress";

export type ProgressEdit = {
  nodeId: string;
  before?: NodeProgress;
  after: NodeProgress;
  unlocked: string[];
  override: boolean;
};

export type SkillAction =
  | { type: "advance" }
  | { type: "status"; status: NodeStatus }
  | { type: "rank"; delta: 1 | -1 }
  | { type: "part"; id: string; checked: boolean }
  | { type: "note"; note: string };

export function advanceSkill(
  bundle: RoadmapBundle,
  nodeId: string,
  action: SkillAction = { type: "advance" },
): ProgressEdit | undefined {
  const node = bundle.nodes.find((n) => n.id === nodeId);
  if (!node) return;
  const mode = bundle.roadmap.settings.lockMode;
  const context = makeGraphContext(bundle.edges, bundle.progress, mode);
  const state = effectiveState(node, context);
  if (state === "locked" && mode === "strict" && action.type !== "note") return;
  const before = context.progress.get(nodeId);
  const now = new Date(
    Math.max(Date.now(), Date.parse(before?.updatedAt ?? "") + 1 || 0),
  ).toISOString();
  let rank = before?.rank ?? 0;
  let status = before?.status ?? "not_started";
  let partsDone = before?.partsDone ?? [];
  let note = before?.note;
  switch (action.type) {
    case "note":
      if (action.note.length > 20000 || action.note === note) return;
      note = action.note;
      break;
    case "part": {
      if (
        !node.parts.some((part) => part.id === action.id) ||
        partsDone.includes(action.id) === action.checked
      )
        return;
      partsDone = action.checked
        ? [...partsDone, action.id]
        : partsDone.filter((id) => id !== action.id);
      if (action.checked && status === "not_started") status = "in_progress";
      break;
    }
    case "status":
      if (status === action.status) return;
      status = action.status;
      if (status === "not_started") {
        rank = 0;
        partsDone = [];
      } else if (status === "mastered") rank = node.maxRank;
      else rank = Math.min(rank, node.maxRank - 1);
      break;
    case "advance":
      if (state === "mastered") return;
      rank =
        node.maxRank === 1 && state !== "in_progress"
          ? 0
          : Math.min(rank + 1, node.maxRank);
      status = rank === node.maxRank ? "mastered" : "in_progress";
      break;
    case "rank":
      rank += action.delta;
      if (rank < 0 || rank > node.maxRank) return;
      status = rank === node.maxRank ? "mastered" : "in_progress";
      break;
  }
  const after: NodeProgress = {
    schemaVersion: 1,
    roadmapId: bundle.roadmap.id,
    nodeId,
    partsDone,
    note,
    rank,
    status,
    startedAt:
      status === "not_started" ? undefined : (before?.startedAt ?? now),
    masteredAt: status === "mastered" ? (before?.masteredAt ?? now) : undefined,
    updatedAt: now,
  };
  if (action.type === "note")
    return { nodeId, before, after, unlocked: [], override: false };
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
