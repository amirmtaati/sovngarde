import { z } from "zod";

export const schemaVersion = 1;
export const idSchema = z.string().regex(/^[A-Za-z0-9_-]{12}$/);
const dateSchema = z.iso.datetime();
const versioned = { schemaVersion: z.literal(schemaVersion) };
const tracked = { ...versioned, updatedAt: dateSchema };
const title = (max: number) =>
  z
    .string()
    .transform((value) => value.replace(/\p{Cc}/gu, "").trim())
    .pipe(z.string().min(1).max(max));
const text = (max: number) => z.string().max(max);
const tags = z.array(title(40)).max(50).default([]);
const coordinate = z.number();
export const pointSchema = z.strictObject({ x: coordinate, y: coordinate });
export const httpUrlSchema = z.url({ protocol: /^https?$/ });
export const themeSchema = z.enum(["frost", "ember", "verdant", "void"]);
export const lockModeSchema = z.enum(["strict", "soft", "free"]);
export const nodeStatusSchema = z.enum([
  "not_started",
  "in_progress",
  "mastered",
]);
export const resourceTypeSchema = z.enum([
  "article",
  "video",
  "course",
  "book",
  "paper",
  "docs",
  "repo",
  "tool",
  "exercise",
  "other",
]);

export const resourceSchema = z.strictObject({
  id: idSchema,
  title: title(120),
  url: httpUrlSchema,
  type: resourceTypeSchema,
  author: text(120).optional(),
  free: z.boolean().optional(),
  minutes: z.int().positive().optional(),
  primary: z.boolean().optional(),
  note: text(200).optional(),
});

const resourcesSchema = z
  .array(resourceSchema)
  .max(50)
  .refine(
    (resources) =>
      new Set(resources.map((resource) => resource.id)).size ===
        resources.length &&
      resources.filter((resource) => resource.primary).length <= 1,
    "Resource IDs must be unique and at most one resource can be primary.",
  );

export const partSchema = z.strictObject({
  id: idSchema,
  title: title(80),
  note: text(2_000).optional(),
  resources: resourcesSchema.default([]),
});

export const roadmapSchema = z.strictObject({
  ...tracked,
  id: idSchema,
  title: title(80),
  subtitle: text(120).optional(),
  description: text(4_000).optional(),
  theme: themeSchema,
  tags,
  settings: z.strictObject({
    lockMode: lockModeSchema,
    showLabels: z.enum(["auto", "always", "hover"]),
  }),
  origin: z
    .strictObject({
      templateId: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      templateVersion: z.int().positive(),
    })
    .optional(),
  constellationOrder: z.array(idSchema),
  galaxyLayout: z.record(idSchema, pointSchema),
  createdAt: dateSchema,
});

export const constellationSchema = z.strictObject({
  ...tracked,
  id: idSchema,
  roadmapId: idSchema,
  title: title(80),
  blurb: text(200).optional(),
  glyph: text(40).optional(),
  accent: z
    .string()
    .regex(/^[a-z][a-z0-9-]*$/)
    .max(40)
    .optional(),
  outline: z
    .array(z.tuple([coordinate, coordinate]))
    .max(500)
    .default([]),
  bounds: z
    .strictObject({ w: z.number().positive(), h: z.number().positive() })
    .default({ w: 2000, h: 1200 }),
});

export const skillNodeSchema = z
  .strictObject({
    ...tracked,
    id: idSchema,
    constellationId: idSchema,
    title: title(60),
    summary: text(200).optional(),
    body: text(20_000).optional(),
    kind: z.enum(["skill", "milestone", "project"]),
    tier: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
    maxRank: z.int().min(1).max(5),
    weight: z.number().positive().default(1),
    estimateHours: z.number().positive().optional(),
    ...pointSchema.shape,
    parts: z.array(partSchema).max(100).default([]),
    resources: resourcesSchema.default([]),
    tags,
  })
  .refine(
    (node) =>
      new Set(node.parts.map((part) => part.id)).size === node.parts.length,
    { path: ["parts"], message: "Part IDs must be unique within a node." },
  );

export const edgeSchema = z.strictObject({
  ...tracked,
  id: idSchema,
  roadmapId: idSchema,
  from: idSchema,
  to: idSchema,
  kind: z.enum(["requires", "recommends"]),
  minState: z.enum(["in_progress", "mastered"]).default("mastered"),
});

export const nodeProgressSchema = z
  .strictObject({
    ...tracked,
    nodeId: idSchema,
    roadmapId: idSchema,
    status: nodeStatusSchema,
    rank: z.int().min(0).max(5),
    partsDone: z.array(idSchema).max(100),
    note: text(20_000).optional(),
    startedAt: dateSchema.optional(),
    masteredAt: dateSchema.optional(),
  })
  .refine(
    (progress) =>
      new Set(progress.partsDone).size === progress.partsDone.length,
    {
      path: ["partsDone"],
      message: "Completed part IDs must be unique.",
    },
  );

export type Roadmap = z.infer<typeof roadmapSchema>;
export type Constellation = z.infer<typeof constellationSchema>;
export type SkillNode = z.infer<typeof skillNodeSchema>;
export type Part = z.infer<typeof partSchema>;
export type Resource = z.infer<typeof resourceSchema>;
export type ResourceType = z.infer<typeof resourceTypeSchema>;
export type Edge = z.infer<typeof edgeSchema>;
export type NodeProgress = z.infer<typeof nodeProgressSchema>;
export type NodeStatus = z.infer<typeof nodeStatusSchema>;
export type LockMode = z.infer<typeof lockModeSchema>;
export type Point = z.infer<typeof pointSchema>;
export type EffectiveState =
  | "locked"
  | "available"
  | "in_progress"
  | "mastered";
