"use client";

import {
  type KeyboardEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { en } from "@/copy/en";
import { intersects } from "@/lib/graph/camera-geometry";
import { buildScene, guideStars, type SceneNode } from "@/lib/graph/scene";
import { spatialNeighbor } from "@/lib/graph/spatial-navigation";
import type { RoadmapBundle } from "@/lib/schema/bundles";
import type { Constellation } from "@/lib/schema/records";
import { EdgePath } from "./edge-path";
import { GraphControls, GraphLegend } from "./graph-chrome";
import { Minimap } from "./minimap";
import { GraphDefs, NodeGlyph, nodeLabel } from "./node-glyph";
import { useCameraGestures } from "./use-camera-gestures";
import { useGraphCamera } from "./use-graph-camera";
import { useSceneProjection } from "./use-scene-projection";

const arrows = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
} as const;

export function GraphCanvas({
  bundle,
  constellation,
}: {
  bundle: RoadmapBundle;
  constellation: Constellation;
}) {
  const surface = useRef<SVGSVGElement>(null);
  const world = useRef<SVGGElement>(null);
  const pendingFocus = useRef<string | null>(null);
  const prefix = useId();
  const scene = useMemo(
    () => buildScene(bundle, constellation),
    [bundle, constellation],
  );
  const { bounds, outline } = constellation;
  const guide = useMemo(
    () => guideStars(constellation.id, bounds.w, bounds.h),
    [constellation.id, bounds.w, bounds.h],
  );
  const controls = useGraphCamera(bounds, scene.nodes, surface);
  const magnify = useCameraGestures(surface, controls);
  const { region, simplified } = useSceneProjection(
    surface,
    world,
    controls,
    scene.dense,
  );
  const [focusId, setFocusId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const active = (focusId && scene.byId.get(focusId)) || scene.lead;
  const visible = scene.nodes.filter(
    (node) =>
      node.id === active?.id ||
      !region ||
      intersects(region, {
        left: node.x,
        right: node.x,
        top: node.y,
        bottom: node.y,
      }),
  );

  useLayoutEffect(() => {
    if (!pendingFocus.current) return;
    const target = surface.current?.querySelector<SVGAElement>(
      `[data-node-hit="${pendingFocus.current}"]`,
    );
    if (target) {
      target.focus({ preventScroll: true });
      pendingFocus.current = null;
    }
  });

  function focusNode(node: SceneNode) {
    pendingFocus.current = node.id;
    setFocusId(node.id);
    controls.focus(node);
  }

  function onNodeKey(event: KeyboardEvent<Element>, node: SceneNode) {
    const direction = arrows[event.key as keyof typeof arrows];
    if (direction) {
      event.preventDefault();
      const neighbor = spatialNeighbor(node, scene.nodes, direction);
      if (neighbor) focusNode(neighbor);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      controls.focus(node);
    }
  }

  return (
    <section
      className="graph-frame"
      aria-label={en.graph.canvasLabel(constellation.title)}
    >
      <svg
        ref={surface}
        className="graph-surface"
        data-dense={scene.dense}
        data-labels={bundle.roadmap.settings.showLabels}
        role="application"
        aria-label={en.graph.canvasLabel(constellation.title)}
        onDoubleClick={(event) => {
          if (
            !(event.target instanceof Element) ||
            !event.target.closest("[data-node-hit]")
          ) {
            magnify(event.clientX, event.clientY);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "0") controls.fit();
          else if (event.key === "+" || event.key === "=")
            controls.zoomBy(1.28);
          else if (event.key === "-") controls.zoomBy(1 / 1.28);
          else return;
          event.preventDefault();
        }}
      >
        <GraphDefs prefix={prefix} />
        <g ref={world} className="graph-world" data-camera-world>
          <svg
            aria-hidden="true"
            className="graph-decoration"
            overflow="visible"
          >
            {outline.length > 1 && (
              <polyline
                className="graph-outline"
                points={outline.map(([x, y]) => `${x},${y}`).join(" ")}
              />
            )}
            {guide.map(({ index, x, y, r }) => (
              <circle key={index} cx={x} cy={y} r={r} className="graph-dust" />
            ))}
            {scene.edges
              .filter((edge) => !region || intersects(region, edge.bounds))
              .map((edge) => (
                <EdgePath
                  key={edge.id}
                  edge={edge}
                  prefix={prefix}
                  simplified={simplified}
                />
              ))}
            {visible.map((node) => (
              <NodeGlyph
                key={node.id}
                node={node}
                prefix={prefix}
                highlighted={hoverId === node.id || focusId === node.id}
              />
            ))}
          </svg>
          {visible.map((node) => (
            <a
              className="graph-node-link"
              key={node.id}
              data-node-hit={node.id}
              href={`#${prefix}-skill-${node.id}`}
              aria-label={nodeLabel(node)}
              tabIndex={active?.id === node.id ? 0 : -1}
              onFocus={() => setFocusId(node.id)}
              onPointerEnter={() => setHoverId(node.id)}
              onPointerLeave={() => setHoverId(null)}
              onClick={(event) => {
                if (
                  event.metaKey ||
                  event.ctrlKey ||
                  event.altKey ||
                  event.shiftKey
                )
                  return;
                event.preventDefault();
                event.currentTarget.focus({ preventScroll: true });
                controls.focus(node);
              }}
              onKeyDown={(event) => onNodeKey(event, node)}
            >
              <circle
                id={`${prefix}-skill-${node.id}`}
                className="graph-hit-target"
                data-tier={node.tier}
                data-kind={node.kind}
                cx={node.x}
                cy={node.y}
                r="22"
              />
            </a>
          ))}
        </g>
      </svg>
      {!scene.nodes.length && (
        <p className="graph-empty" role="status">
          {en.graph.empty}
        </p>
      )}
      <GraphControls controls={controls} />
      <GraphLegend />
      <Minimap
        world={bounds}
        nodes={scene.nodes}
        edges={scene.edges}
        controls={controls}
      />
    </section>
  );
}
