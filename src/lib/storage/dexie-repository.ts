import { z } from "zod";
import {
  advanceSkill,
  type ProgressEdit,
  type SkillAction,
} from "../graph/explore";
import {
  progressFitsNode,
  type RoadmapBundle,
  reconcileProgress,
  roadmapBundleSchema,
  type StructureBundle,
  structureBundleSchema,
} from "../schema/bundles";
import { parseVersioned } from "../schema/migrations";
import {
  constellationSchema,
  edgeSchema,
  idSchema,
  type NodeProgress,
  nodeProgressSchema,
  roadmapSchema,
  schemaVersion,
  skillNodeSchema,
} from "../schema/records";
import { cloneStructure } from "../templates/templates";
import { SovngardeDatabase } from "./database";
import { type Repository, StructureConflictError } from "./repository";

const byUpdate = (a: { updatedAt: string }, b: { updatedAt: string }) =>
  Date.parse(a.updatedAt) - Date.parse(b.updatedAt);
const tombstoneSchema = z.strictObject({
  id: z.string(),
  kind: z.literal("tombstone"),
  schemaVersion: z.literal(schemaVersion),
  updatedAt: z.iso.datetime(),
});

const retentionMs = 30 * 24 * 60 * 60 * 1000;

function removedIds(
  previous: readonly { id: string }[],
  next: readonly { id: string }[],
) {
  const retained = new Set(next.map(({ id }) => id));
  return previous.filter(({ id }) => !retained.has(id)).map(({ id }) => id);
}

function preserveNewer<T extends { id: string; updatedAt: string }>(
  previous: readonly T[],
  next: readonly T[],
) {
  const byId = new Map(previous.map((item) => [item.id, item]));
  return next.map((item) => {
    const saved = byId.get(item.id);
    return saved && byUpdate(saved, item) > 0 ? saved : item;
  });
}

export class DexieRepository implements Repository {
  constructor(private readonly db = new SovngardeDatabase()) {}

  async listRoadmaps() {
    return (await this.db.roadmaps.toArray())
      .map((record) => parseVersioned(roadmapSchema, record))
      .sort((a, b) => byUpdate(b, a) || a.title.localeCompare(b.title, "en"));
  }

  loadRoadmap(id: string) {
    const key = idSchema.parse(id);
    return this.db.transaction("r", this.db.tables, () => this.readBundle(key));
  }

  async saveStructure(input: StructureBundle, expectedRevision?: string) {
    await this.writeStructure(input, false, expectedRevision);
  }

  async replaceStructure(input: StructureBundle) {
    await this.writeStructure(input, true);
  }

  private async writeStructure(
    input: StructureBundle,
    snapshot: boolean,
    expectedRevision?: string,
  ) {
    const draft = structureBundleSchema.parse({
      roadmap: parseVersioned(roadmapSchema, input.roadmap),
      constellations: input.constellations.map((item) =>
        parseVersioned(constellationSchema, item),
      ),
      nodes: input.nodes.map((item) => parseVersioned(skillNodeSchema, item)),
      edges: input.edges.map((item) => parseVersioned(edgeSchema, item)),
    });
    const id = draft.roadmap.id;
    const created = await this.db.transaction(
      "rw",
      this.db.tables,
      async () => {
        const current = await this.readBundle(id);
        if (
          expectedRevision !== undefined &&
          current?.roadmap.updatedAt !== expectedRevision
        ) {
          throw new StructureConflictError();
        }
        const deleted = await this.db.meta.get(`roadmap:${id}`);
        if (deleted) {
          const marker = parseVersioned(tombstoneSchema, deleted);
          if (byUpdate(marker, draft.roadmap) >= 0)
            throw new StructureConflictError();
        }
        if (
          current &&
          !snapshot &&
          byUpdate(current.roadmap, draft.roadmap) > 0
        ) {
          throw new StructureConflictError();
        }
        const next =
          current && !snapshot
            ? structureBundleSchema.parse({
                roadmap: draft.roadmap,
                constellations: preserveNewer(
                  current.constellations,
                  draft.constellations,
                ),
                nodes: preserveNewer(current.nodes, draft.nodes),
                edges: preserveNewer(current.edges, draft.edges),
              })
            : draft;
        await this.assertNoForeignIds(next, current);
        if (current) {
          if (snapshot) await this.snapshot(current);
          await this.prune(current, next);
        }
        await this.db.roadmaps.put(next.roadmap);
        await this.db.constellations.bulkPut(next.constellations);
        await this.db.nodes.bulkPut(next.nodes);
        await this.db.edges.bulkPut(next.edges);
        if (deleted) await this.db.meta.delete(`roadmap:${id}`);
        return !current && (await this.db.roadmaps.count()) === 1;
      },
    );
    if (
      created &&
      typeof navigator !== "undefined" &&
      navigator.storage?.persist
    ) {
      void navigator.storage.persist().catch(() => undefined);
    }
  }

  async advanceSkill(roadmapId: string, nodeId: string, action?: SkillAction) {
    return this.db.transaction("rw", this.db.tables, async () => {
      const current = await this.readBundle(roadmapId);
      const edit = current && advanceSkill(current, nodeId, action);
      if (edit) await this.db.progress.put(edit.after);
      return edit ?? undefined;
    });
  }

  async undoAdvance(edit: ProgressEdit) {
    const key: [string, string] = [edit.after.roadmapId, edit.nodeId];
    return this.db.transaction("rw", this.db.progress, async () => {
      const current = await this.db.progress.get(key);
      if (current?.updatedAt !== edit.after.updatedAt) return false;
      if (edit.before) await this.db.progress.put(edit.before);
      else await this.db.progress.delete(key);
      return true;
    });
  }

  async saveProgress(input: NodeProgress[]) {
    const progress = input.map((item) =>
      parseVersioned(nodeProgressSchema, item),
    );
    await this.db.transaction("rw", this.db.tables, async () => {
      for (const item of progress) {
        const rawNode = await this.db.nodes.get(item.nodeId);
        const node = rawNode && parseVersioned(skillNodeSchema, rawNode);
        const rawGroup =
          node && (await this.db.constellations.get(node.constellationId));
        const group = rawGroup && parseVersioned(constellationSchema, rawGroup);
        const roadmap = await this.db.roadmaps.get(item.roadmapId);
        if (roadmap) parseVersioned(roadmapSchema, roadmap);
        if (
          !roadmap ||
          !node ||
          group?.roadmapId !== item.roadmapId ||
          !progressFitsNode(item, node)
        ) {
          throw new RangeError(
            "Progress does not match a node in that roadmap.",
          );
        }
        const previous = await this.db.progress.get([
          item.roadmapId,
          item.nodeId,
        ]);
        if (
          !previous ||
          byUpdate(item, parseVersioned(nodeProgressSchema, previous)) >= 0
        ) {
          await this.db.progress.put(item);
        }
      }
    });
  }

  async renameRoadmap(id: string, title: string, expectedRevision: string) {
    const current = await this.loadRoadmap(id);
    if (!current || current.roadmap.updatedAt !== expectedRevision)
      throw new StructureConflictError();
    const { roadmap, constellations, nodes, edges } = current;
    await this.saveStructure(
      {
        roadmap: {
          ...roadmap,
          title,
          updatedAt: new Date(
            Math.max(Date.now(), Date.parse(expectedRevision) + 1),
          ).toISOString(),
        },
        constellations,
        nodes,
        edges,
      },
      expectedRevision,
    );
  }

  async duplicateRoadmap(id: string, title: string) {
    const current = await this.loadRoadmap(id);
    if (!current) throw new StructureConflictError();
    const { roadmap, constellations, nodes, edges } = current;
    const copy = cloneStructure({
      roadmap: { ...roadmap, title },
      constellations,
      nodes,
      edges,
    });
    await this.saveStructure(copy);
    return copy.roadmap.id;
  }

  async deleteRoadmap(id: string, expectedRevision?: string) {
    const key = idSchema.parse(id);
    await this.db.transaction("rw", this.db.tables, async () => {
      const current = await this.readBundle(key);
      if (
        expectedRevision !== undefined &&
        current?.roadmap.updatedAt !== expectedRevision
      )
        throw new StructureConflictError();
      if (!current) return;
      await this.snapshot(current);
      await this.prune(current, {
        roadmap: current.roadmap,
        constellations: [],
        nodes: [],
        edges: [],
      });
      await this.db.roadmaps.delete(key);
      await this.db.meta.put({
        id: `roadmap:${key}`,
        kind: "tombstone",
        schemaVersion,
        updatedAt: new Date(
          Math.max(Date.now(), Date.parse(current.roadmap.updatedAt) + 1),
        ).toISOString(),
      });
    });
  }

  private async readBundle(id: string): Promise<RoadmapBundle | null> {
    const raw = await this.db.roadmaps.get(id);
    if (!raw) return null;
    const roadmap = parseVersioned(roadmapSchema, raw);
    const constellations = (
      await this.db.constellations.where("roadmapId").equals(id).toArray()
    ).map((item) => parseVersioned(constellationSchema, item));
    const nodes = (
      await this.db.nodes
        .where("constellationId")
        .anyOf(constellations.map(({ id }) => id))
        .toArray()
    ).map((item) => parseVersioned(skillNodeSchema, item));
    const edges = (
      await this.db.edges.where("roadmapId").equals(id).toArray()
    ).map((item) => parseVersioned(edgeSchema, item));
    const progress = (
      await this.db.progress.where("roadmapId").equals(id).toArray()
    ).map((item) => parseVersioned(nodeProgressSchema, item));
    return roadmapBundleSchema.parse({
      roadmap,
      constellations,
      nodes,
      edges,
      progress,
    });
  }

  private async assertNoForeignIds(
    next: StructureBundle,
    current: StructureBundle | null,
  ) {
    const foreign = async (
      proposed: readonly { id: string }[],
      own: readonly { id: string }[],
      read: (ids: string[]) => Promise<readonly unknown[]>,
    ) =>
      (await read(removedIds(proposed, own))).some(
        (item) => item !== undefined,
      );
    const collisions = await Promise.all([
      foreign(next.constellations, current?.constellations ?? [], (ids) =>
        this.db.constellations.bulkGet(ids),
      ),
      foreign(next.nodes, current?.nodes ?? [], (ids) =>
        this.db.nodes.bulkGet(ids),
      ),
      foreign(next.edges, current?.edges ?? [], (ids) =>
        this.db.edges.bulkGet(ids),
      ),
    ]);
    if (collisions.some(Boolean))
      throw new RangeError("A record ID is already in use by another roadmap.");
  }

  private async prune(previous: RoadmapBundle, next: StructureBundle) {
    const { id: roadmapId } = previous.roadmap;
    const nodes = new Map(next.nodes.map((node) => [node.id, node]));
    const groupIds = removedIds(previous.constellations, next.constellations);
    const nodeIds = removedIds(previous.nodes, next.nodes);
    const edgeIds = removedIds(previous.edges, next.edges);
    const updatedAt = new Date().toISOString();
    await this.db.constellations.bulkDelete(groupIds);
    await this.db.nodes.bulkDelete(nodeIds);
    await this.db.edges.bulkDelete(edgeIds);
    await this.db.progress.bulkDelete(nodeIds.map((id) => [roadmapId, id]));
    for (const item of previous.progress) {
      const node = nodes.get(item.nodeId);
      if (!node) continue;
      const reconciled = reconcileProgress(item, node);
      if (reconciled !== item) await this.db.progress.put(reconciled);
    }
    await this.db.meta.bulkPut(
      [
        ...groupIds.map((id) => `constellation:${id}`),
        ...nodeIds.map((id) => `node:${id}`),
        ...edgeIds.map((id) => `edge:${id}`),
      ].map((id) => ({ id, kind: "tombstone", schemaVersion, updatedAt })),
    );
  }

  private async snapshot(bundle: RoadmapBundle) {
    const now = new Date();
    await this.db.meta
      .where("expiresAt")
      .belowOrEqual(now.toISOString())
      .delete();
    await this.db.meta.put({
      id: `trash:${bundle.roadmap.id}`,
      kind: "trash",
      schemaVersion,
      updatedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + retentionMs).toISOString(),
      bundle,
    });
  }
}
