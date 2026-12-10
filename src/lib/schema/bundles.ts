import { z } from "zod";
import { findCycle } from "../graph/topology";
import {
  constellationSchema,
  edgeSchema,
  type NodeProgress,
  nodeProgressSchema,
  roadmapSchema,
  type SkillNode,
  schemaVersion,
  skillNodeSchema,
} from "./records";

const structureShape = {
  roadmap: roadmapSchema,
  constellations: z.array(constellationSchema),
  nodes: z.array(skillNodeSchema),
  edges: z.array(edgeSchema),
};

function checkStructure(
  data: z.infer<z.ZodObject<typeof structureShape>>,
  ctx: z.RefinementCtx,
) {
  const issue = (path: (string | number)[], message: string) =>
    ctx.addIssue({ code: "custom", path, message });
  for (const key of ["constellations", "nodes", "edges"] as const) {
    const records = data[key];
    if (new Set(records.map(({ id }) => id)).size !== records.length)
      issue([key], "IDs must be unique.");
  }
  const constellations = new Map(
    data.constellations.map((item) => [item.id, item]),
  );
  const { constellationOrder, galaxyLayout, id: roadmapId } = data.roadmap;
  if (
    new Set(constellationOrder).size !== constellations.size ||
    constellationOrder.length !== constellations.size ||
    constellationOrder.some((id) => !constellations.has(id))
  ) {
    issue(
      ["roadmap", "constellationOrder"],
      "Order must list every constellation once.",
    );
  }
  for (const id of Object.keys(galaxyLayout)) {
    if (!constellations.has(id))
      issue(["roadmap", "galaxyLayout", id], "Unknown constellation.");
  }
  for (const [index, item] of data.constellations.entries()) {
    if (item.roadmapId !== roadmapId)
      issue(["constellations", index, "roadmapId"], "Roadmap mismatch.");
  }

  const counts = new Map<string, number>();
  for (const [index, node] of data.nodes.entries()) {
    const constellation = constellations.get(node.constellationId);
    if (!constellation) {
      issue(["nodes", index, "constellationId"], "Unknown constellation.");
      continue;
    }
    const count = (counts.get(constellation.id) ?? 0) + 1;
    counts.set(constellation.id, count);
    if (count === 501)
      issue(["nodes", index], "A constellation can have at most 500 nodes.");
    if (
      node.x < 0 ||
      node.y < 0 ||
      node.x > constellation.bounds.w ||
      node.y > constellation.bounds.h
    ) {
      issue(
        ["nodes", index],
        "Node position must be within its constellation bounds.",
      );
    }
  }

  const nodeIds = new Set(data.nodes.map(({ id }) => id));
  const connections = new Set<string>();
  for (const [index, edge] of data.edges.entries()) {
    const key = `${edge.from}:${edge.to}`;
    if (connections.has(key))
      issue(["edges", index], "This connection already exists.");
    connections.add(key);
    if (
      edge.roadmapId !== roadmapId ||
      !nodeIds.has(edge.from) ||
      !nodeIds.has(edge.to)
    ) {
      issue(["edges", index], "Edge must connect two nodes in its roadmap.");
    } else if (edge.from === edge.to) {
      issue(["edges", index], "An edge cannot connect a node to itself.");
    }
  }
  const cycle = findCycle(data.edges);
  if (cycle) issue(["edges"], `Cyclic prerequisites: ${cycle.join(" → ")}.`);
}

export const structureBundleSchema = z
  .strictObject(structureShape)
  .superRefine(checkStructure);

export function reconcileProgress(
  progress: NodeProgress,
  node: SkillNode,
): NodeProgress {
  const partIds = new Set(node.parts.map(({ id }) => id));
  const partsDone = progress.partsDone.filter((id) => partIds.has(id));
  const rank = Math.min(progress.rank, node.maxRank);
  return rank === progress.rank &&
    partsDone.length === progress.partsDone.length
    ? progress
    : { ...progress, rank, partsDone };
}

export function progressFitsNode(progress: NodeProgress, node: SkillNode) {
  return reconcileProgress(progress, node) === progress;
}

export const roadmapBundleSchema = z
  .strictObject({
    ...structureShape,
    progress: z.array(nodeProgressSchema),
  })
  .superRefine((data, ctx) => {
    checkStructure(data, ctx);
    const nodes = new Map(data.nodes.map((node) => [node.id, node]));
    const seen = new Set<string>();
    for (const [index, progress] of data.progress.entries()) {
      const node = nodes.get(progress.nodeId);
      if (
        progress.roadmapId !== data.roadmap.id ||
        !node ||
        seen.has(progress.nodeId) ||
        !progressFitsNode(progress, node)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["progress", index],
          message: "Progress must match one node, its rank and its parts.",
        });
      }
      seen.add(progress.nodeId);
    }
  });

export const templateBundleSchema = z
  .strictObject({
    schemaVersion: z.literal(schemaVersion),
    templateId: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    templateVersion: z.int().positive(),
    structure: structureBundleSchema,
  })
  .superRefine((template, ctx) => {
    for (const [index, node] of template.structure.nodes.entries()) {
      if (!node.resources.some((resource) => resource.primary)) {
        ctx.addIssue({
          code: "custom",
          path: ["structure", "nodes", index, "resources"],
          message: "Every template node needs exactly one primary resource.",
        });
      }
    }
  });

export type StructureBundle = z.infer<typeof structureBundleSchema>;
export type RoadmapBundle = z.infer<typeof roadmapBundleSchema>;
export type RoadmapTemplate = z.infer<typeof templateBundleSchema>;
