import { en } from "@/copy/en";
import type { GalaxyCluster } from "@/lib/graph/galaxy";

export function ClusterArt({ cluster }: { cluster: GalaxyCluster }) {
  const { stars, edges, group } = cluster;
  const { w, h } = group.bounds;
  const bounds = stars.reduce(
    (box, star) => ({
      left: Math.min(box.left, star.x),
      right: Math.max(box.right, star.x),
      top: Math.min(box.top, star.y),
      bottom: Math.max(box.bottom, star.y),
    }),
    { left: w * 0.15, right: w * 0.85, top: h * 0.15, bottom: h * 0.85 },
  );
  const scale = Math.min(
    196 / Math.max(1, bounds.right - bounds.left),
    112 / Math.max(1, bounds.bottom - bounds.top),
  );
  const x = (n: number) => (n - (bounds.left + bounds.right) / 2) * scale;
  const y = (n: number) => (n - (bounds.top + bounds.bottom) / 2) * scale;
  if (!stars.length)
    return (
      <>
        <path d="M-50,26 0,-31 53,22 -50,26" className="map-empty" />
        <circle cx="0" cy="-31" r="4" data-state="locked" />
      </>
    );
  return (
    <>
      {edges.map((edge) => (
        <line
          key={edge.id}
          x1={x(edge.from.x)}
          y1={y(edge.from.y)}
          x2={x(edge.to.x)}
          y2={y(edge.to.y)}
          data-kind={edge.kind}
        />
      ))}
      {stars.map((star) => (
        <circle
          key={star.id}
          cx={x(star.x)}
          cy={y(star.y)}
          r={stars.length > 90 ? 2.2 : 3.2}
          data-state={star.state}
        />
      ))}
    </>
  );
}

export function RoadmapArt({ clusters }: { clusters: GalaxyCluster[] }) {
  if (!clusters.length)
    return (
      <svg viewBox="-110 -64 220 128" className="map-art" aria-hidden="true">
        <path d="M-50,26 0,-31 53,22 -50,26" className="map-empty" />
        <circle cx="0" cy="-31" r="4" data-state="locked" />
      </svg>
    );
  const columns = Math.ceil(Math.sqrt(clusters.length));
  const rows = Math.ceil(clusters.length / columns);
  return (
    <svg
      viewBox={`0 0 ${columns * 225} ${rows * 130}`}
      className="map-art"
      aria-hidden="true"
    >
      {clusters.map((cluster, index) => (
        <g
          key={cluster.group.id}
          transform={`translate(${112.5 + (index % columns) * 225} ${65 + Math.floor(index / columns) * 130})`}
        >
          <ClusterArt cluster={cluster} />
        </g>
      ))}
    </svg>
  );
}

export function ClusterCounts({ cluster }: { cluster: GalaxyCluster }) {
  return en.navigation.clusterStats(
    cluster.mastered,
    cluster.stars.length,
    Math.ceil(cluster.hours),
  );
}
