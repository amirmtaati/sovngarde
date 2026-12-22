import { describe, expect, it } from "vitest";
import {
  addConstellation,
  addSkill,
  autoLayout,
  connectSkills,
  duplicateSkills,
  moveConstellation,
  moveOrderedItem,
  moveSkill,
  nearbyAlignment,
  removeConstellation,
  skillsInRectangle,
  translateSkills,
  updateConnection,
} from "../../src/lib/graph/editor";
import { structureBundleSchema } from "../../src/lib/schema/bundles";
import { createDocumentStore } from "../../src/stores/document-store";
import { sampleStructure } from "./fixtures";

describe("roadmap authoring", () => {
  it("creates, arranges, connects, rejects cycles and removes incident edges", () => {
    const draft = sampleStructure();
    const group = addConstellation(draft, "Robotics");
    const a = addSkill(draft, group, "Sensors");
    const b = addSkill(draft, group, "Control");
    const first = draft.nodes.find((node) => node.id === a);
    const second = draft.nodes.find((node) => node.id === b);
    expect(
      Math.hypot(
        (first?.x ?? 0) - (second?.x ?? 0),
        (first?.y ?? 0) - (second?.y ?? 0),
      ),
    ).toBeGreaterThanOrEqual(90);
    connectSkills(draft, a, b);
    expect(() => connectSkills(draft, b, a)).toThrow(/cycle/);
    expect(() => connectSkills(draft, a, b)).toThrow(/already exists/);
    expect(() => connectSkills(draft, a, a)).toThrow(/itself/);
    moveSkill(draft, a, { x: -40, y: 121 });
    expect(first).toMatchObject({ x: 0, y: 120 });
    autoLayout(draft, group);
    expect(structureBundleSchema.safeParse(draft).success).toBe(true);
    removeConstellation(draft, group);
    expect(draft.nodes.some((node) => node.id === a)).toBe(false);
    expect(draft.edges.some((edge) => edge.from === a)).toBe(false);
    expect(structureBundleSchema.safeParse(draft).success).toBe(true);
  });

  it("restores validated structure through undo and redo", () => {
    const store = createDocumentStore(sampleStructure());
    store.getState().editStructure((draft) => {
      addConstellation(draft, "New");
    });
    expect(store.getState().structure.constellations).toHaveLength(3);
    store.temporal.getState().undo();
    expect(store.getState().structure.constellations).toHaveLength(2);
    store.temporal.getState().redo();
    expect(store.getState().structure.constellations).toHaveLength(3);
  });
});

describe("advanced editing", () => {
  it("preserves selection geometry while clamping a snapped translation", () => {
    const draft = sampleStructure();
    const group = addConstellation(draft, "Layout");
    const a = addSkill(draft, group, "A", { x: 100, y: 100 });
    const b = addSkill(draft, group, "B", { x: 240, y: 180 });
    translateSkills(draft, [a, b], { x: -380, y: 27 }, true, a);
    expect(draft.nodes.find((node) => node.id === a)).toMatchObject({
      x: 0,
      y: 120,
    });
    expect(draft.nodes.find((node) => node.id === b)).toMatchObject({
      x: 140,
      y: 200,
    });
    expect(
      skillsInRectangle(
        draft.nodes.filter((node) => node.constellationId === group),
        { x: 160, y: 210 },
        { x: 0, y: 100 },
      ),
    ).toEqual([a, b]);
  });

  it("duplicates only the selection and its internal edges with fresh nested IDs", () => {
    const draft = sampleStructure();
    const group = addConstellation(draft, "Layout");
    const a = addSkill(draft, group, "A");
    const b = addSkill(draft, group, "B");
    const c = addSkill(draft, group, "C");
    const node = draft.nodes.find((node) => node.id === a);
    if (!node) throw new Error("Missing skill");
    node.parts.push({
      id: "part00000001",
      title: "Test",
      resources: [
        {
          id: "link00000001",
          title: "Reference",
          url: "https://example.com",
          type: "docs",
        },
      ],
    });
    connectSkills(draft, a, b);
    connectSkills(draft, b, c);
    const copied = duplicateSkills(draft, [a, b]);
    expect(copied).toHaveLength(2);
    const [first, second] = copied;
    expect(draft.edges.filter((edge) => copied.includes(edge.from))).toEqual([
      expect.objectContaining({ from: first, to: second }),
    ]);
    const clone = draft.nodes.find((node) => node.id === first);
    expect(clone?.parts[0]?.id).not.toBe(node.parts[0]?.id);
    expect(clone?.parts[0]?.resources[0]?.id).not.toBe(
      node.parts[0]?.resources[0]?.id,
    );
    expect(clone?.title).toBe("A (copy)");
    expect(structureBundleSchema.safeParse(draft).success).toBe(true);
  });

  it("rejects changing a recommendation into a cyclic prerequisite and reorders without changing IDs", () => {
    const draft = sampleStructure();
    const group = addConstellation(draft, "Layout");
    const a = addSkill(draft, group, "A");
    const b = addSkill(draft, group, "B");
    connectSkills(draft, a, b);
    connectSkills(draft, b, a, "recommends");
    const edge = draft.edges.find((edge) => edge.from === b && edge.to === a);
    if (!edge) throw new Error("Missing edge");
    expect(() =>
      updateConnection(draft, edge.id, "requires", "mastered"),
    ).toThrow(/cycle/);
    expect(edge.kind).toBe("recommends");
    updateConnection(draft, edge.id, "recommends", "in_progress");
    expect(edge.minState).toBe("in_progress");
    const list = [{ id: a }, { id: b }];
    moveOrderedItem(list, b, -1);
    expect(list.map((item) => item.id)).toEqual([b, a]);
  });
});

it("stores raw galaxy coordinates and selects nearby alignment guides", () => {
  const draft = sampleStructure();
  const group = addConstellation(draft, "Layout");
  moveConstellation(draft, group, { x: -310, y: 240 });
  expect(draft.roadmap.galaxyLayout[group]).toEqual({ x: -310, y: 240 });
  expect(structureBundleSchema.safeParse(draft).success).toBe(true);
  const closeX = { x: 102, y: 140 },
    closeY = { x: 180, y: 99 };
  expect(
    nearbyAlignment(
      { x: 100, y: 100 },
      [closeX, closeY, { x: 300, y: 300 }],
      5,
    ),
  ).toEqual({ x: closeX, y: closeY });
});
