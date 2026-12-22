import { describe, expect, it } from "vitest";
import {
  addConstellation,
  addSkill,
  autoLayout,
  connectSkills,
  moveSkill,
  removeConstellation,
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
