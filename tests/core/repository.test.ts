// @vitest-environment node
import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { UpdateRequiredError } from "../../src/lib/schema/migrations";
import { SovngardeDatabase } from "../../src/lib/storage/database";
import { DexieRepository } from "../../src/lib/storage/dexie-repository";
import { StructureConflictError } from "../../src/lib/storage/repository";
import { createRoadmapSession } from "../../src/stores/roadmap-session";
import { date, id, later, progressFor, sampleStructure } from "./fixtures";

let db: SovngardeDatabase;
let repository: DexieRepository;
let nextDatabase = 0;
beforeEach(() => {
  db = new SovngardeDatabase(`sovngarde-test-${++nextDatabase}`);
  repository = new DexieRepository(db);
});
afterEach(() => db.delete());

it("persists separate progress and rejects invalid batches atomically", async () => {
  const sample = sampleStructure();
  await repository.saveStructure(sample);
  expect(await repository.listRoadmaps()).toEqual([sample.roadmap]);
  expect(await repository.loadRoadmap(id(1))).toEqual({
    ...sample,
    progress: [],
  });
  const progress = {
    ...progressFor(11, "in_progress"),
    rank: 2,
    partsDone: [id(20)],
  };
  await expect(
    repository.saveProgress([progress, progressFor(99, "mastered")]),
  ).rejects.toThrow("Progress does not match");
  expect(await db.progress.count()).toBe(0);
  await repository.saveProgress([progress]);
  await repository.saveProgress([
    {
      ...progressFor(11, "mastered"),
      updatedAt: "2025-12-31T23:59:59.000Z",
    },
  ]);
  expect((await repository.loadRoadmap(id(1)))?.progress).toEqual([progress]);
  expect(await db.nodes.get(id(11))).not.toHaveProperty("status");
});

it("prunes deleted nodes and reconciles stale part IDs and ranks in the same transaction", async () => {
  const sample = sampleStructure();
  await repository.saveStructure(sample);
  await repository.saveProgress([
    { ...progressFor(11, "in_progress"), rank: 2, partsDone: [id(20)] },
    progressFor(12, "mastered"),
  ]);
  await repository.saveStructure(
    {
      ...sample,
      roadmap: { ...sample.roadmap, updatedAt: later },
      nodes: sample.nodes
        .filter((node) => node.id !== id(12))
        .map((node) =>
          node.id === id(11)
            ? { ...node, maxRank: 1, parts: [], updatedAt: later }
            : node,
        ),
      edges: [],
    },
    date,
  );
  const loaded = await repository.loadRoadmap(id(1));
  expect(loaded?.nodes.map(({ id }) => id)).toEqual([id(11), id(13)]);
  expect(loaded?.edges).toEqual([]);
  expect(loaded?.progress).toMatchObject([
    { rank: 1, partsDone: [], nodeId: id(11) },
  ]);
  expect(await db.meta.get(`node:${id(12)}`)).toMatchObject({
    kind: "tombstone",
  });
  await expect(repository.saveStructure(sample, date)).rejects.toBeInstanceOf(
    StructureConflictError,
  );
});

it("protects foreign IDs and newer records from writes", async () => {
  const sample = sampleStructure();
  await repository.saveStructure(sample);
  const foreign = {
    roadmap: { ...sample.roadmap, id: id(4) },
    constellations: sample.constellations.map((item) => ({
      ...item,
      roadmapId: id(4),
    })),
    nodes: sample.nodes,
    edges: [],
  };
  await expect(repository.saveStructure(foreign)).rejects.toThrow(
    "already in use",
  );
  expect(await repository.loadRoadmap(id(4))).toBeNull();

  const node = await db.nodes.get(id(11));
  if (!node) throw new Error("Missing test node.");
  Reflect.set(node, "schemaVersion", 2);
  await db.nodes.put(node);
  await expect(repository.loadRoadmap(id(1))).rejects.toBeInstanceOf(
    UpdateRequiredError,
  );
  await expect(repository.saveStructure(sample)).rejects.toBeInstanceOf(
    UpdateRequiredError,
  );
  expect(await db.nodes.get(id(11))).toMatchObject({ schemaVersion: 2 });
});

it("snapshots an explicit replacement, and deleting a roadmap blocks stale resurrection", async () => {
  const sample = sampleStructure();
  await repository.saveStructure(sample);
  await repository.replaceStructure({
    ...sample,
    roadmap: { ...sample.roadmap, title: "Replacement", updatedAt: later },
  });
  expect(await db.meta.get(`trash:${id(1)}`)).toMatchObject({
    kind: "trash",
    bundle: { roadmap: { title: sample.roadmap.title } },
  });
  await repository.deleteRoadmap(id(1));
  expect(await repository.loadRoadmap(id(1))).toBeNull();
  expect(await db.meta.get(`roadmap:${id(1)}`)).toMatchObject({
    kind: "tombstone",
  });
  await expect(repository.saveStructure(sample)).rejects.toBeInstanceOf(
    StructureConflictError,
  );
});

it("serializes session saves and undoes structure without undoing progress", async () => {
  const sample = sampleStructure();
  await repository.saveStructure(sample);
  const initial = await repository.loadRoadmap(id(1));
  if (!initial) throw new Error("Missing test roadmap.");
  const onError = vi.fn();
  const session = createRoadmapSession(repository, initial, onError);

  session.document.getState().editStructure((draft) => {
    draft.roadmap.title = "Renamed";
  });
  session.progress.getState().putProgress(progressFor(11, "in_progress"));
  await session.flush();
  expect((await repository.loadRoadmap(id(1)))?.roadmap.title).toBe("Renamed");

  session.document.temporal.getState().undo();
  await session.flush();
  expect((await repository.loadRoadmap(id(1)))?.roadmap.title).toBe(
    sample.roadmap.title,
  );
  expect((await repository.loadRoadmap(id(1)))?.progress[0]?.status).toBe(
    "in_progress",
  );

  session.document.temporal.getState().redo();
  await session.close();
  expect((await repository.loadRoadmap(id(1)))?.roadmap.title).toBe("Renamed");
  expect(onError).not.toHaveBeenCalled();
});

it("removes persisted progress from the active session when a skill is deleted", async () => {
  const sample = sampleStructure();
  await repository.saveStructure(sample);
  await repository.saveProgress([progressFor(11, "mastered")]);
  const initial = await repository.loadRoadmap(id(1));
  if (!initial) throw new Error("Missing test roadmap.");
  const session = createRoadmapSession(repository, initial, vi.fn());

  session.document.getState().editStructure((draft) => {
    draft.nodes = draft.nodes.filter((node) => node.id !== id(11));
    draft.edges = draft.edges.filter(
      (edge) => edge.from !== id(11) && edge.to !== id(11),
    );
  });
  await session.flush();
  expect(session.progress.getState().items).toEqual([]);

  session.document.temporal.getState().undo();
  await session.close();
  expect((await repository.loadRoadmap(id(1)))?.nodes).toHaveLength(3);
  expect((await repository.loadRoadmap(id(1)))?.progress).toEqual([]);
});

it("renames, duplicates and deletes roadmaps without mixing progress or overwriting stale revisions", async () => {
  const sample = sampleStructure();
  await repository.saveStructure(sample);
  await repository.saveProgress([
    {
      ...progressFor(11, "in_progress"),
      rank: 1,
      partsDone: [id(20)],
      note: "Private",
    },
  ]);
  await repository.renameRoadmap(id(1), "Renamed", date);
  const renamed = await repository.loadRoadmap(id(1));
  expect(renamed?.roadmap.title).toBe("Renamed");
  expect(renamed?.progress[0]?.note).toBe("Private");
  await expect(
    repository.renameRoadmap(id(1), "Stale", date),
  ).rejects.toBeInstanceOf(StructureConflictError);
  await expect(repository.deleteRoadmap(id(1), date)).rejects.toBeInstanceOf(
    StructureConflictError,
  );

  const copyId = await repository.duplicateRoadmap(id(1), "Fresh Copy");
  const duplicate = await repository.loadRoadmap(copyId);
  expect(duplicate?.roadmap.title).toBe("Fresh Copy");
  expect(duplicate?.progress).toEqual([]);
  expect(duplicate?.nodes.map(({ title }) => title).sort()).toEqual(
    sample.nodes.map(({ title }) => title).sort(),
  );
  expect(
    duplicate?.nodes.every(
      (node) => !sample.nodes.some((source) => source.id === node.id),
    ),
  ).toBe(true);
  expect(
    duplicate?.constellations.every((group) => group.roadmapId === copyId),
  ).toBe(true);
  expect(
    duplicate?.edges.every(
      (edge) =>
        edge.roadmapId === copyId &&
        duplicate.nodes.some((node) => node.id === edge.from) &&
        duplicate.nodes.some((node) => node.id === edge.to),
    ),
  ).toBe(true);
  expect(
    duplicate?.nodes.find(({ title }) => title === "Alpha")?.parts[0]?.id,
  ).not.toBe(id(20));
  expect(await repository.loadRoadmap(id(1))).toEqual(renamed);
  await repository.deleteRoadmap(copyId, duplicate?.roadmap.updatedAt);
  expect(await repository.loadRoadmap(copyId)).toBeNull();
  expect(await db.meta.get(`trash:${copyId}`)).toMatchObject({ kind: "trash" });
  expect(await repository.loadRoadmap(id(1))).toEqual(renamed);
});
