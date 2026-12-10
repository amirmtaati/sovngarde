import Dexie, { type EntityTable, type Table } from "dexie";
import type { RoadmapBundle } from "../schema/bundles";
import type {
  Constellation,
  Edge,
  NodeProgress,
  Roadmap,
  SkillNode,
} from "../schema/records";

export const databaseName = "sovngarde";

type Metadata = {
  id: string;
  schemaVersion: 1;
  updatedAt: string;
} & (
  | { kind: "trash"; expiresAt: string; bundle: RoadmapBundle }
  | { kind: "tombstone" }
);

export class SovngardeDatabase extends Dexie {
  declare roadmaps: EntityTable<Roadmap, "id">;
  declare constellations: EntityTable<Constellation, "id">;
  declare nodes: EntityTable<SkillNode, "id">;
  declare edges: EntityTable<Edge, "id">;
  declare progress: Table<NodeProgress, [string, string]>;
  declare meta: Table<Metadata, string>;

  constructor(name = databaseName) {
    super(name);
    this.version(1).stores({
      roadmaps: "id",
      constellations: "id, roadmapId",
      nodes: "id, constellationId",
      edges: "id, roadmapId, from, to",
      progress: "[roadmapId+nodeId]",
      meta: "id, expiresAt",
    });
  }
}
