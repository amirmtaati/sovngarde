import { type CSSProperties, memo } from "react";
import { en } from "@/copy/en";
import type { SceneNode } from "@/lib/graph/scene";
import type { EffectiveState } from "@/lib/schema/records";

import { MasterySparks } from "./mastery-sparks";

const star4 = "M0 -10 L2.6 -2.6 10 0 2.6 2.6 0 10 -2.6 2.6 -10 0 -2.6 -2.6Z";
const star8 =
  "M0 -12 L2.5 -4.1 8.5 -8.5 4.1 -2.5 12 0 4.1 2.5 8.5 8.5 2.5 4.1 0 12 -2.5 4.1 -8.5 8.5 -4.1 2.5 -12 0 -4.1 -2.5 -8.5 -8.5 -2.5 -4.1Z";

export function nodeLabel(node: SceneNode) {
  return en.graph.nodeLabel(
    node.title,
    en.graph.states[node.state],
    node.rank,
    node.maxRank,
    node.unmet,
  );
}

function Shape({ kind, tier }: Pick<SceneNode, "kind" | "tier">) {
  if (kind === "project")
    return (
      <>
        <path d="M0 -14 14 0 0 14 -14 0Z" className="graph-glyph-outline" />
        <circle r="3" className="graph-glyph-fill" />
      </>
    );
  if (kind === "milestone")
    return (
      <>
        <path
          d="M0 -15 13 -7.5 13 7.5 0 15 -13 7.5 -13 -7.5Z"
          className="graph-glyph-outline"
        />
        <path d={star4} transform="scale(.68)" className="graph-glyph-fill" />
      </>
    );
  return (
    <>
      {tier === 4 && (
        <>
          <circle r="16" className="graph-glyph-outline" />
          <circle r="20" className="graph-glyph-outline graph-keystone-ticks" />
        </>
      )}
      <path
        d={tier >= 3 ? star8 : star4}
        transform={
          tier === 1 ? "scale(.7)" : tier === 2 ? "scale(.9)" : undefined
        }
        className="graph-glyph-fill"
      />
    </>
  );
}

export function GraphDefs({ prefix }: { prefix: string }) {
  const states: Exclude<EffectiveState, "locked">[] = [
    "available",
    "in_progress",
    "mastered",
  ];
  return (
    <defs>
      {states.map((state) => (
        <radialGradient
          key={state}
          id={`${prefix}-halo-${state}`}
          className={`graph-color-${state}`}
        >
          <stop offset="0%" stopColor="currentColor" stopOpacity=".4" />
          <stop offset="56%" stopColor="currentColor" stopOpacity=".16" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
      ))}
    </defs>
  );
}

export const NodeGlyph = memo(function NodeGlyph({
  node,
  prefix,
  highlighted,
  selected,
  charging,
  wake,
  ignite,
}: {
  node: SceneNode;
  prefix: string;
  highlighted: boolean;
  selected: boolean;
  charging: boolean;
  wake: boolean;
  ignite: boolean;
}) {
  const labelY = node.labelAbove ? -25 : 31;
  return (
    <g
      className={`graph-node graph-color-${node.state}`}
      data-wake={wake}
      data-ignite={ignite}
      data-tier={node.tier}
      data-highlighted={highlighted}
      data-node-state={node.state}
      transform={`translate(${node.x} ${node.y})`}
      style={{ "--graph-depth": Math.min(12, node.depth) } as CSSProperties}
    >
      {node.state !== "locked" && (
        <circle
          className="graph-node-halo"
          r={node.state === "mastered" ? 41 : 31}
          fill={`url(#${prefix}-halo-${node.state})`}
        />
      )}
      {selected && (
        <g className="explore-rings">
          <circle r="25" />
          <circle r="28" strokeDasharray="3 5" />
        </g>
      )}
      {charging && (
        <circle
          className="explore-charge"
          r="29"
          pathLength="1"
          transform="rotate(-90)"
        />
      )}
      {ignite && <MasterySparks />}
      {ignite && <circle className="explore-shock" r="18" />}
      <g className="graph-glyph-shape">
        <Shape kind={node.kind} tier={node.tier} />
        {node.state === "mastered" && (
          <circle r="23" className="graph-mastered-orbit" />
        )}
        {node.state === "in_progress" && (
          <circle
            className="graph-rank-ring"
            r="20"
            pathLength="1"
            strokeDasharray={`${Math.max(0.08, node.completion)} 1`}
            transform="rotate(-90)"
          />
        )}
        {node.state === "locked" && (
          <path
            d="M-3 -18v-2a3 3 0 0 1 6 0v2m-5 0h4v5h-4z"
            className="graph-glyph-outline"
          />
        )}
      </g>
      <g className="graph-pips">
        {Array.from({ length: node.maxRank }, (_, index) => {
          const x = (index - (node.maxRank - 1) / 2) * 6;
          return (
            <circle
              key={x}
              cx={x}
              cy={23 - Math.abs(x) * 0.16}
              r="1.45"
              opacity={index < node.rank ? 1 : 0.3}
            />
          );
        })}
      </g>
      <text className="graph-label" y={labelY} textAnchor="middle">
        {node.title}
      </text>
      {node.parts > 0 && (
        <text
          className="graph-parts"
          y={labelY + (node.labelAbove ? -16 : 17)}
          textAnchor="middle"
        >
          {en.graph.parts(node.finishedParts, node.parts)}
        </text>
      )}
    </g>
  );
});
