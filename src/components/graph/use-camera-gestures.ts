"use client";

import { useGesture } from "@use-gesture/react";
import type { RefObject } from "react";
import {
  maxZoom,
  minZoom,
  worldPoint,
  zoomAt,
} from "@/lib/graph/camera-geometry";
import type { Point } from "@/lib/schema/records";
import type { GraphCamera } from "./use-graph-camera";

export function useCameraGestures(
  surface: RefObject<SVGSVGElement | null>,
  controls: GraphCamera,
) {
  function local(x: number, y: number): Point {
    const box = surface.current?.getBoundingClientRect();
    return { x: x - (box?.left ?? 0), y: y - (box?.top ?? 0) };
  }

  useGesture(
    {
      onDrag: ({
        event,
        first,
        last,
        pinching,
        canceled,
        cancel,
        movement,
        velocity,
        direction,
        memo,
      }) => {
        if (
          pinching ||
          canceled ||
          (first &&
            event.target instanceof Element &&
            event.target.closest("[data-node-hit]"))
        ) {
          cancel();
          return;
        }

        if (first) controls.stop();
        const start = memo ?? controls.camera.get();
        const next = {
          ...start,
          x: start.x + movement[0],
          y: start.y + movement[1],
        };
        controls.move(next);
        if (last && !controls.reduced) {
          const current = controls.camera.get();
          controls.flyTo({
            ...current,
            x: current.x + Math.min(230, velocity[0] * 130) * direction[0],
            y: current.y + Math.min(230, velocity[1] * 130) * direction[1],
          });
        }
        return start;
      },
      onPinch: ({ first, origin, offset: [k], memo }) => {
        if (first) controls.stop();
        const cursor = local(...origin);
        const anchor = memo ?? worldPoint(controls.camera.get(), cursor);
        controls.move({
          k,
          x: cursor.x - anchor.x * k,
          y: cursor.y - anchor.y * k,
        });
        return anchor;
      },
      onWheel: ({ event, delta: [, dy] }) => {
        if (event.ctrlKey) return;
        if (event.cancelable) event.preventDefault();
        controls.stop();
        const point = local(event.clientX, event.clientY);
        const camera = controls.camera.get();
        controls.move(zoomAt(camera, point, camera.k * Math.exp(-dy * 0.0016)));
      },
    },
    {
      target: surface,
      eventOptions: { passive: false },
      drag: { filterTaps: true, threshold: 4, pointer: { keys: false } },
      pinch: {
        from: () => [controls.camera.get().k, 0],
        scaleBounds: { min: minZoom, max: maxZoom },
      },
    },
  );

  return (x: number, y: number) => {
    const current = controls.camera.get();
    controls.flyTo(zoomAt(current, local(x, y), current.k * 1.5));
  };
}
