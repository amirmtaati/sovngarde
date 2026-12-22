import type { RoadmapBundle } from "../schema/bundles";
import {
  constellationProgress,
  effectiveState,
  makeGraphContext,
  nodeCompletion,
} from "./progress";

const goldenAngle = Math.PI * (3 - Math.sqrt(5));
const clusterSpacing = 290;
const padding = 155;

export function defaultGalaxyPoint(index: number) {
  const radius = clusterSpacing * Math.sqrt(index);
  return {
    x: radius * Math.cos(index * goldenAngle),
    y: radius * Math.sin(index * goldenAngle),
  };
}

// Group locally instead of relying on the newer Map.groupBy browser API.
function groupBy<T, K>(items: readonly T[], keyFor: (item: T) => K) {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyFor(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

export function galaxyLayout(bundle: RoadmapBundle) {
  const { roadmap, constellations, nodes, edges, progress } = bundle;
  const context = makeGraphContext(edges, progress, roadmap.settings.lockMode);
  const groups = new Map(constellations.map((group) => [group.id, group]));
  const skills = groupBy(nodes, (node) => node.constellationId);
  const groupByNode = new Map(
    nodes.map((node) => [node.id, node.constellationId]),
  );
  const links = groupBy(edges, (edge) => groupByNode.get(edge.from));
  const clusters = roadmap.constellationOrder.flatMap((id, index) => {
    const group = groups.get(id);
    if (!group) return [];
    const point = roadmap.galaxyLayout[id] ?? defaultGalaxyPoint(index);
    const local = skills.get(id) ?? [];
    const stars = local.map((node) => ({
      ...node,
      state: effectiveState(node, context),
    }));
    const byId = new Map(stars.map((star) => [star.id, star]));
    return [
      {
        ...point,
        group,
        stars,
        edges: (links.get(id) ?? []).flatMap((edge) => {
          const from = byId.get(edge.from);
          const to = byId.get(edge.to);
          return from && to ? [{ from, to, id: edge.id, kind: edge.kind }] : [];
        }),
        level: constellationProgress(local, context.progress).level,
        mastered: stars.filter((star) => star.state === "mastered").length,
        hours: local.reduce(
          (hours, node) =>
            hours +
            (node.estimateHours ?? 0) *
              (1 - nodeCompletion(node, context.progress.get(node.id))),
          0,
        ),
      },
    ];
  });
  const min = clusters.reduce(
    (bound, cluster) => ({
      x: Math.min(bound.x, cluster.x),
      y: Math.min(bound.y, cluster.y),
    }),
    { x: 0, y: 0 },
  );
  const max = clusters.reduce(
    (bound, cluster) => ({
      x: Math.max(bound.x, cluster.x),
      y: Math.max(bound.y, cluster.y),
    }),
    { x: 0, y: 0 },
  );
  const bounds = {
    w: max.x - min.x + padding * 2,
    h: max.y - min.y + padding * 2,
  };
  return {
    bounds,
    origin: { x: min.x - padding, y: min.y - padding },
    clusters: clusters.map((cluster) => ({
      ...cluster,
      x: cluster.x - min.x + padding,
      y: cluster.y - min.y + padding,
    })),
  };
}

export type GalaxyCluster = ReturnType<typeof galaxyLayout>["clusters"][number];
