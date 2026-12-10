export const duration = {
  instant: 0.08,
  fast: 0.16,
  base: 0.24,
  slow: 0.42,
  cinematic: 0.9,
  epic: 1.4,
} as const;

export const ease = {
  standard: [0.2, 0.8, 0.2, 1],
  emphasized: [0.16, 1, 0.3, 1],
  exit: [0.4, 0, 1, 1],
  inOutSoft: [0.65, 0, 0.35, 1],
} as const;

export const spring = {
  ui: { type: "spring", stiffness: 380, damping: 32, mass: 0.9 },
  panel: { type: "spring", stiffness: 260, damping: 30 },
  node: { type: "spring", stiffness: 520, damping: 24 },
  camera: { type: "spring", stiffness: 90, damping: 20, mass: 1.2 },
  gentle: { type: "spring", stiffness: 140, damping: 22 },
} as const;

export const stagger = { list: 0.04, nodes: 0.012, edges: 0.02 } as const;
