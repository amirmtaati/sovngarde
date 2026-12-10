import {
  type RoadmapBundle,
  reconcileProgress,
  type StructureBundle,
} from "../lib/schema/bundles";
import type { Repository } from "../lib/storage/repository";
import { createDocumentStore } from "./document-store";
import { createProgressStore } from "./progress-store";
import { createCameraStore, createViewStore } from "./view-stores";

const debounceMs = 300;

function revisedStructure(before: StructureBundle, after: StructureBundle) {
  const updatedAt = new Date(
    Math.max(Date.now(), Date.parse(before.roadmap.updatedAt) + 1),
  ).toISOString();
  function editedRecords<T extends { id: string; updatedAt: string }>(
    previous: T[],
    next: T[],
  ) {
    const original = new Map(previous.map((item) => [item.id, item]));
    return next.map((item) => {
      const current = original.get(item.id);
      if (
        current &&
        JSON.stringify({ ...item, updatedAt: current.updatedAt }) ===
          JSON.stringify(current)
      ) {
        return current;
      }
      return { ...item, updatedAt };
    });
  }
  return {
    roadmap: { ...after.roadmap, updatedAt },
    constellations: editedRecords(before.constellations, after.constellations),
    nodes: editedRecords(before.nodes, after.nodes),
    edges: editedRecords(before.edges, after.edges),
  };
}

export function createRoadmapSession(
  repository: Repository,
  bundle: RoadmapBundle,
  onSaveError: (error: unknown) => void,
) {
  const { progress: initialProgress, ...initialStructure } = bundle;
  const document = createDocumentStore(initialStructure);
  const progress = createProgressStore(bundle.roadmap.id, initialProgress);
  const view = createViewStore();
  const camera = createCameraStore();
  let structureRef = document.getState().structure;
  let stored = structureRef;
  let progressRef = progress.getState().items;
  let queued = Promise.resolve();
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function write() {
    const structure = document.getState().structure;
    const items = progress.getState().items;
    const structureChanged = structureRef !== structure;
    if (structureChanged) {
      if (structure.roadmap.id !== bundle.roadmap.id) {
        throw new RangeError("A roadmap session cannot change its roadmap ID.");
      }
      const revision = revisedStructure(stored, structure);
      await repository.saveStructure(revision, stored.roadmap.updatedAt);
      stored = revision;
      structureRef = structure;
    }
    if (!structureChanged && items === progressRef) return;
    const old = new Map(progressRef.map((item) => [item.nodeId, item]));
    const nodes = new Map(stored.nodes.map((item) => [item.id, item]));
    const normalized = items.flatMap((item) => {
      const node = nodes.get(item.nodeId);
      return node ? [reconcileProgress(item, node)] : [];
    });
    const changed = new Set(
      items
        .filter((item) => item !== old.get(item.nodeId))
        .map(({ nodeId }) => nodeId),
    );
    if (changed.size) {
      await repository.saveProgress(
        normalized.filter(({ nodeId }) => changed.has(nodeId)),
      );
    }
    progressRef = items;
    // Keep edits made while the transaction was running for the next scheduled save.
    if (
      document.getState().structure === structure &&
      progress.getState().items === items &&
      (normalized.length !== items.length ||
        normalized.some((item, index) => item !== items[index]))
    ) {
      progressRef = normalized;
      progress.setState({ items: normalized });
    }
  }

  function flush() {
    clearTimeout(timer);
    const save = queued.then(write);
    queued = save.catch((error: unknown) => {
      onSaveError(error);
    });
    return save;
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      void flush().catch(() => undefined);
    }, debounceMs);
  }

  const disconnectDocument = document.subscribe(schedule);
  const disconnectProgress = progress.subscribe(schedule);
  const notify = () => {
    void flush().catch(() => undefined);
  };
  const page = typeof window === "undefined" ? undefined : window;
  function onVisibilityChange() {
    if (page?.document.hidden) notify();
  }
  page?.document.addEventListener("visibilitychange", onVisibilityChange);
  page?.addEventListener("beforeunload", notify);
  return {
    document,
    progress,
    view,
    camera,
    flush,
    async close() {
      disconnectDocument();
      disconnectProgress();
      page?.document.removeEventListener(
        "visibilitychange",
        onVisibilityChange,
      );
      page?.removeEventListener("beforeunload", notify);
      await flush();
    },
  };
}
