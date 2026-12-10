"use client";

import { memo, type PointerEvent, useEffect, useRef } from "react";
import { en } from "@/copy/en";
import {
  centerCamera,
  type Extent,
  visibleWorld,
} from "@/lib/graph/camera-geometry";
import type { SceneEdge, SceneNode } from "@/lib/graph/scene";
import type { GraphCamera } from "./use-graph-camera";

const Miniature = memo(function Miniature({
  nodes,
  edges,
}: {
  nodes: SceneNode[];
  edges: SceneEdge[];
}) {
  return (
    <>
      {edges.map(({ id, from, to }) => (
        <line
          key={id}
          x1={from.x}
          y1={from.y}
          x2={to.x}
          y2={to.y}
          className="minimap-edge"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {nodes.map(({ id, x, y, state }) => (
        <circle
          key={id}
          cx={x}
          cy={y}
          r={13}
          className={`minimap-node graph-color-${state}`}
        />
      ))}
    </>
  );
});

export function Minimap({
  world,
  nodes,
  edges,
  controls,
}: {
  world: Extent;
  nodes: SceneNode[];
  edges: SceneEdge[];
  controls: GraphCamera;
}) {
  const map = useRef<SVGSVGElement>(null);
  const indicator = useRef<SVGRectElement>(null);
  const { camera, viewport } = controls;

  useEffect(() => {
    function update() {
      const bounds = visibleWorld(camera.get(), viewport.current);
      const rect = indicator.current;
      if (!rect) return;
      rect.setAttribute("x", String(bounds.left));
      rect.setAttribute("y", String(bounds.top));
      rect.setAttribute("width", String(bounds.right - bounds.left));
      rect.setAttribute("height", String(bounds.bottom - bounds.top));
    }
    update();
    return camera.on("change", update);
  }, [camera, viewport]);

  function pointAt(event: PointerEvent<HTMLButtonElement>) {
    const matrix = map.current?.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      matrix.inverse(),
    );
    controls.stop();
    controls.move(
      centerCamera(
        {
          x: Math.max(0, Math.min(world.w, point.x)),
          y: Math.max(0, Math.min(world.h, point.y)),
        },
        camera.get().k,
        viewport.current,
      ),
    );
  }

  return (
    <button
      type="button"
      className="glass-panel graph-minimap"
      aria-label={en.graph.minimap}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        pointAt(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId))
          pointAt(event);
      }}
      onClick={(event) => {
        if (!event.detail) controls.fit();
      }}
      onKeyDown={(event) => {
        const step = 65;
        const { x, y, k } = camera.get();
        switch (event.key) {
          case "ArrowUp":
            controls.flyTo({ x, y: y + step, k });
            break;
          case "ArrowDown":
            controls.flyTo({ x, y: y - step, k });
            break;
          case "ArrowLeft":
            controls.flyTo({ x: x + step, y, k });
            break;
          case "ArrowRight":
            controls.flyTo({ x: x - step, y, k });
            break;
          default:
            return;
        }
        event.preventDefault();
      }}
    >
      <svg ref={map} viewBox={`0 0 ${world.w} ${world.h}`} aria-hidden="true">
        <Miniature nodes={nodes} edges={edges} />
        <rect
          ref={indicator}
          className="minimap-viewport"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </button>
  );
}
