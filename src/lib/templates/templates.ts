import { nanoid } from "nanoid";
import blank from "../../../content/templates/blank.json";
import {
  type RoadmapTemplate,
  type StructureBundle,
  structureBundleSchema,
  templateBundleSchema,
} from "../schema/bundles";
import { parseVersioned } from "../schema/migrations";
import type { Resource } from "../schema/records";

const templates: Readonly<Record<string, unknown>> = { blank };

export function listTemplateIds() {
  return Object.keys(templates);
}

export function loadTemplate(id: string) {
  return Object.hasOwn(templates, id)
    ? parseVersioned(templateBundleSchema, templates[id])
    : null;
}

export function copyTemplate(input: RoadmapTemplate, now = new Date()) {
  const template = parseVersioned(templateBundleSchema, input);
  return cloneStructure(
    {
      ...template.structure,
      roadmap: {
        ...template.structure.roadmap,
        origin: {
          templateId: template.templateId,
          templateVersion: template.templateVersion,
        },
      },
    },
    now,
  );
}

// Duplicate structure without copying private learner progress or notes.
export function cloneStructure(input: StructureBundle, now = new Date()) {
  const { roadmap, constellations, nodes, edges } =
    structureBundleSchema.parse(input);
  const roadmapId = nanoid(12);
  const groups = new Map(constellations.map(({ id }) => [id, nanoid(12)]));
  const skills = new Map(nodes.map(({ id }) => [id, nanoid(12)]));
  const date = now.toISOString();
  const copyResources = (resources: Resource[]) =>
    resources.map((resource) => ({ ...resource, id: nanoid(12) }));
  function remap(map: Map<string, string>, id: string) {
    const next = map.get(id);
    if (!next) throw new RangeError("Template references a missing record.");
    return next;
  }

  return structureBundleSchema.parse({
    roadmap: {
      ...roadmap,
      id: roadmapId,
      constellationOrder: roadmap.constellationOrder.map((id) =>
        remap(groups, id),
      ),
      galaxyLayout: Object.fromEntries(
        Object.entries(roadmap.galaxyLayout).map(([id, point]) => [
          remap(groups, id),
          point,
        ]),
      ),
      createdAt: date,
      updatedAt: date,
    },
    constellations: constellations.map((item) => ({
      ...item,
      id: remap(groups, item.id),
      roadmapId,
      updatedAt: date,
    })),
    nodes: nodes.map((item) => ({
      ...item,
      id: remap(skills, item.id),
      constellationId: remap(groups, item.constellationId),
      updatedAt: date,
      parts: item.parts.map((part) => ({
        ...part,
        id: nanoid(12),
        resources: copyResources(part.resources),
      })),
      resources: copyResources(item.resources),
    })),
    edges: edges.map((edge) => ({
      ...edge,
      id: nanoid(12),
      roadmapId,
      from: remap(skills, edge.from),
      to: remap(skills, edge.to),
      updatedAt: date,
    })),
  });
}
