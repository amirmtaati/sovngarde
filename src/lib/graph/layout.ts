import type { Edge, Point, SkillNode } from "../schema/records";
import { analyzeTopology, compareNodes } from "./topology";

const spacing = 122;
const margin = 52;

function seededOffsets(seed: string) {
  let value = 2166136261;
  for (const letter of seed)
    value = Math.imul(value ^ letter.charCodeAt(0), 16777619);
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return (value / 2 ** 32) * 28 - 14;
  };
}

export function layoutConstellation(
  nodes: readonly SkillNode[],
  edges: readonly Edge[],
  bounds: { w: number; h: number },
  seed: string,
) {
  const { depth, incoming, outgoing, order } = analyzeTopology(nodes, edges);
  const layers: SkillNode[][] = [];
  for (const node of order) {
    const layer = depth.get(node.id) ?? 0;
    const group = layers[layer] ?? [];
    group.push(node);
    layers[layer] = group;
  }

  const positions = new Map<string, number>();
  for (const group of layers) {
    for (const [index, node] of group.entries()) {
      positions.set(node.id, index - (group.length - 1) / 2);
    }
  }
  for (const reverse of [false, true, false, true]) {
    const groups = reverse ? [...layers].reverse() : layers;
    for (const group of groups) {
      const index = reverse ? outgoing : incoming;
      const centers = new Map(
        group.map((node) => {
          const neighbors = index.get(node.id) ?? [];
          const sum = neighbors.reduce(
            (total, edge) =>
              total + (positions.get(reverse ? edge.to : edge.from) ?? 0),
            0,
          );
          return [
            node.id,
            neighbors.length
              ? sum / neighbors.length
              : (positions.get(node.id) ?? 0),
          ];
        }),
      );
      group.sort(
        (a, b) =>
          (centers.get(a.id) ?? 0) - (centers.get(b.id) ?? 0) ||
          compareNodes(a, b),
      );
      for (const [index, node] of group.entries()) {
        positions.set(node.id, index - (group.length - 1) / 2);
      }
    }
  }

  // With ±14 units of jitter, 122-unit spacing guarantees at least 94 units on one axis.
  const widest = Math.max(1, ...layers.map((layer) => layer.length));
  const size = {
    w: Math.max(bounds.w, (widest - 1) * spacing + margin * 2),
    h: Math.max(bounds.h, (layers.length - 1) * spacing + margin * 2),
  };
  const top = (size.h - Math.max(0, layers.length - 1) * spacing) / 2;
  const offset = seededOffsets(seed);
  const points = new Map<string, Point>();
  layers.forEach((group, layer) => {
    group.forEach((node) => {
      points.set(node.id, {
        x: size.w / 2 + (positions.get(node.id) ?? 0) * spacing + offset(),
        y: size.h - top - layer * spacing + offset(),
      });
    });
  });
  // Pull each star slightly toward its neighbors while reserving enough lane spacing.
  const relaxed = new Map<string, Point>();
  for (const [id, point] of points) {
    const neighbors = [
      ...(incoming.get(id) ?? []).map(({ from }) => points.get(from)),
      ...(outgoing.get(id) ?? []).map(({ to }) => points.get(to)),
    ].filter((neighbor) => neighbor !== undefined);
    const center = size.w / 2 + (positions.get(id) ?? 0) * spacing;
    const target = neighbors.length
      ? neighbors.reduce((sum, neighbor) => sum + neighbor.x, 0) /
        neighbors.length
      : point.x;
    const displacement = Math.min(5, Math.max(-5, (target - point.x) * 0.06));
    const x = Math.min(
      center + 14,
      Math.max(center - 14, point.x + displacement),
    );
    relaxed.set(id, { ...point, x });
  }
  return { positions: relaxed, bounds: size };
}
