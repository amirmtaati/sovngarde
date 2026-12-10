import type { RoadmapBundle, StructureBundle } from "../schema/bundles";
import type { NodeProgress, Roadmap } from "../schema/records";

export interface Repository {
  listRoadmaps(): Promise<Roadmap[]>;
  loadRoadmap(id: string): Promise<RoadmapBundle | null>;
  saveStructure(
    bundle: StructureBundle,
    expectedRevision?: string,
  ): Promise<void>;
  saveProgress(items: NodeProgress[]): Promise<void>;
  deleteRoadmap(id: string): Promise<void>;
}

export class StructureConflictError extends Error {
  constructor() {
    super("A newer roadmap revision is already stored.");
    this.name = "StructureConflictError";
  }
}
