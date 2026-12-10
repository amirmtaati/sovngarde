import { type CSSProperties, memo } from "react";
import type { SceneEdge } from "@/lib/graph/scene";

export const EdgePath = memo(function EdgePath({
  edge,
  hot,
  sweep,
  simplified,
  prefix,
}: {
  edge: SceneEdge;
  hot: boolean;
  sweep: boolean;
  simplified: boolean;
  prefix: string;
}) {
  const { from, to, bend, kind, lit } = edge;
  const direction = simplified ? "L" : `Q${bend.x} ${bend.y}`;
  const d = `M${from.x} ${from.y} ${direction} ${to.x} ${to.y}`;
  const gradient = `${prefix}-edge-${edge.id}`;
  return (
    <g
      data-hot={hot}
      data-sweep={sweep}
      data-edge-kind={kind}
      data-edge-lit={lit}
      className="graph-edge"
      style={{ "--graph-depth": Math.min(12, from.depth) } as CSSProperties}
    >
      {lit && (
        <>
          <defs>
            <linearGradient
              id={gradient}
              gradientUnits="userSpaceOnUse"
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
            >
              <stop
                className={`graph-color-${from.state}`}
                offset="0%"
                stopColor="currentColor"
              />
              <stop
                className={`graph-color-${to.state}`}
                offset="100%"
                stopColor="currentColor"
              />
            </linearGradient>
          </defs>
          <path
            className="graph-edge-glow"
            d={d}
            pathLength="1"
            stroke={`url(#${gradient})`}
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
      <path
        className="graph-edge-line"
        d={d}
        pathLength={kind === "requires" ? "1" : undefined}
        stroke={lit ? `url(#${gradient})` : undefined}
        vectorEffect="non-scaling-stroke"
      />
    </g>
  );
});
