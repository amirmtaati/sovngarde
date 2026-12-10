import { expect, it } from "vitest";
import {
  roadmapBundleSchema,
  structureBundleSchema,
  templateBundleSchema,
} from "../../src/lib/schema/bundles";
import {
  parseVersioned,
  UpdateRequiredError,
} from "../../src/lib/schema/migrations";
import { resourceSchema, roadmapSchema } from "../../src/lib/schema/records";
import {
  copyTemplate,
  listTemplateIds,
  loadTemplate,
} from "../../src/lib/templates/templates";
import { id, progressFor, requires, sampleStructure } from "./fixtures";

it("rejects foreign, cyclic and out-of-bounds structures and invalid progress references", () => {
  const sample = sampleStructure();
  const cyclic = structureBundleSchema.safeParse({
    ...sample,
    edges: [...sample.edges, requires(13, 11)],
  });
  expect(cyclic.error?.issues[0]?.message).toContain(id(13));
  expect(
    structureBundleSchema.safeParse({
      ...sample,
      nodes: sample.nodes.map((node) => ({ ...node, x: -1 })),
    }).success,
  ).toBe(false);
  expect(
    structureBundleSchema.safeParse({
      ...sample,
      constellations: sample.constellations.map((item) => ({
        ...item,
        roadmapId: id(5),
      })),
    }).success,
  ).toBe(false);
  expect(
    roadmapBundleSchema.safeParse({
      ...sample,
      progress: [{ ...progressFor(11, "in_progress"), partsDone: [id(24)] }],
    }).success,
  ).toBe(false);
  expect(
    resourceSchema.safeParse({
      id: id(6),
      title: "Ref",
      type: "docs",
      url: "file:///etc/hosts",
    }).success,
  ).toBe(false);
});

it("validates the current schema, strips control characters and detects future versions", () => {
  const { roadmap } = sampleStructure();
  expect(
    parseVersioned(roadmapSchema, { ...roadmap, title: "  Control\x00 lab  " })
      .title,
  ).toBe("Control lab");
  expect(() =>
    parseVersioned(roadmapSchema, { ...roadmap, schemaVersion: 2 }),
  ).toThrow(UpdateRequiredError);
  expect(() =>
    parseVersioned(roadmapSchema, { ...roadmap, schemaVersion: 0 }),
  ).toThrow("Unsupported schema version");
});

it("loads a blank template and remaps every relationship when copying a populated template", () => {
  expect(listTemplateIds()).toEqual(["blank"]);
  expect(loadTemplate("toString")).toBeNull();
  expect(loadTemplate("blank")?.structure.nodes).toEqual([]);
  const resource = {
    id: id(6),
    title: "Reference",
    type: "docs",
    url: "https://developer.mozilla.org/",
    primary: true,
  };
  const sample = sampleStructure();
  const template = templateBundleSchema.parse({
    schemaVersion: 1,
    templateId: "demo",
    templateVersion: 2,
    structure: {
      ...sample,
      nodes: sample.nodes.map((node) => ({ ...node, resources: [resource] })),
    },
  });
  const a = copyTemplate(template);
  const b = copyTemplate(template);
  expect(a.roadmap.id).not.toBe(b.roadmap.id);
  expect(a.roadmap.origin).toEqual({ templateId: "demo", templateVersion: 2 });
  expect(a.roadmap.constellationOrder).toEqual(
    a.constellations.map(({ id }) => id),
  );
  expect(a.edges[0]?.from).toBe(a.nodes[0]?.id);
  expect(a.edges[0]?.to).toBe(a.nodes[1]?.id);
  expect(a.nodes[0]?.resources[0]?.id).not.toBe(resource.id);
  expect(a.nodes[0]?.parts[0]?.id).not.toBe(sample.nodes[0]?.parts[0]?.id);
  expect(structureBundleSchema.safeParse(b).success).toBe(true);
});
