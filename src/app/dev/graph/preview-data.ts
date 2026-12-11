import { en } from "@/copy/en";
import { roadmapBundleSchema } from "@/lib/schema/bundles";
import type { SkillNode } from "@/lib/schema/records";

const roadmapId = "signalsDemo1";
const constellationId = "signalsGroup";
const date = "2026-01-01T00:00:00.000Z";
const tracked = { updatedAt: date, schemaVersion: 1 };
const id = (index: number) => `sig${index.toString().padStart(9, "0")}`;
const layout = [
  [435, 875, 2, "skill"],
  [970, 908, 2, "skill"],
  [710, 738, 3, "skill"],
  [372, 641, 2, "skill"],
  [1054, 688, 2, "skill"],
  [579, 495, 3, "skill"],
  [811, 521, 3, "skill"],
  [358, 350, 2, "milestone"],
  [1059, 416, 1, "skill"],
  [695, 219, 4, "project"],
  [970, 191, 4, "milestone"],
] as const satisfies readonly (readonly [
  number,
  number,
  number,
  SkillNode["kind"],
])[];
const connections = [
  [0, 2],
  [0, 3],
  [1, 4],
  [2, 5],
  [2, 6],
  [3, 5],
  [4, 8],
  [5, 7],
  [5, 9],
  [6, 9],
  [6, 10],
  [8, 10],
  [7, 9, "recommends"],
  [9, 10, "recommends"],
] as const;

const group = {
  ...tracked,
  id: constellationId,
  roadmapId,
  title: en.graph.sampleConstellation,
  bounds: { w: 1420, h: 1080 },
  outline: [
    [248, 948],
    [290, 684],
    [216, 429],
    [316, 258],
    [604, 138],
    [1000, 108],
    [1169, 257],
    [1203, 560],
    [1149, 846],
    [1039, 982],
    [574, 974],
    [248, 948],
  ],
};

export const previewBundle = roadmapBundleSchema.parse({
  roadmap: {
    ...tracked,
    id: roadmapId,
    title: en.graph.sampleRoadmap,
    theme: "frost",
    createdAt: date,
    settings: { lockMode: "strict", showLabels: "auto" },
    constellationOrder: [constellationId],
    galaxyLayout: {},
  },
  constellations: [group],
  nodes: layout.map(([x, y, tier, kind], index) => ({
    ...tracked,
    id: id(index),
    constellationId,
    title: en.graph.sampleSkills[index],
    x,
    y,
    tier,
    kind,
    ...(index === 3
      ? {
          body: en.panel.sampleBody,
          parts: [
            {
              id: "signalPart01",
              title: en.panel.samplePart,
              resources: [
                {
                  id: "signalRef001",
                  title: en.panel.sampleLink,
                  type: "course",
                  url: "https://ocw.mit.edu/courses/6-003-signals-and-systems-fall-2011/",
                  free: true,
                  primary: true,
                  note: en.panel.sampleHint,
                },
              ],
            },
            { id: "signalPart02", title: en.panel.sampleSecond },
          ],
          resources: [
            {
              id: "signalRef002",
              title: en.panel.sampleDocs,
              type: "docs",
              url: "https://docs.scipy.org/doc/scipy/reference/signal.html",
              free: true,
              primary: true,
            },
          ],
        }
      : {}),
    maxRank: index < 3 ? 3 : 1,
  })),
  edges: connections.map(([from, to, kind], index) => ({
    ...tracked,
    id: id(index + 100),
    roadmapId,
    from: id(from),
    to: id(to),
    kind: kind ?? "requires",
  })),
  progress: [0, 1, 2].map((index) => ({
    ...tracked,
    roadmapId,
    nodeId: id(index),
    status: index === 2 ? "in_progress" : "mastered",
    rank: index === 2 ? 1 : 3,
    partsDone: [],
  })),
});
