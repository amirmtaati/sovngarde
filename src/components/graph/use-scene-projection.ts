"use client";

import { type RefObject, useContext, useEffect, useState } from "react";
import { SkyCameraOffset } from "@/components/sky/sky-camera-offset";
import {
  type Camera,
  cullingRegion,
  type WorldRect,
  zoomBand,
} from "@/lib/graph/camera-geometry";
import type { GraphCamera } from "./use-graph-camera";

function sameRegion(a: WorldRect | null, b: WorldRect) {
  return (
    a &&
    a.left === b.left &&
    a.right === b.right &&
    a.top === b.top &&
    a.bottom === b.bottom
  );
}

export function useSceneProjection(
  surface: RefObject<SVGSVGElement | null>,
  layer: RefObject<SVGGElement | null>,
  controls: GraphCamera,
  dense: boolean,
) {
  const offset = useContext(SkyCameraOffset);
  const { camera, resize, fitted, viewport } = controls;
  const [region, setRegion] = useState<WorldRect | null>(null);
  const [simplified, setSimplified] = useState(false);

  useEffect(() => {
    const svg = surface.current;
    const group = layer.current;
    if (!svg || !group) return;
    let lastRegion: WorldRect | null = null;
    let lastBand: ReturnType<typeof zoomBand> | undefined;
    function project({ x, y, k }: Camera) {
      if (!svg || !group) return;
      group.setAttribute("transform", `translate(${x} ${y}) scale(${k})`);
      svg.style.setProperty("--graph-hit-size", `${22 / k}px`);
      svg.style.setProperty("--graph-label-size", `${Math.min(31, 12 / k)}px`);
      const band = zoomBand(k);
      if (band !== lastBand) {
        lastBand = band;
        svg.dataset.zoom = band;
        setSimplified(band === "distant");
      }
      if (offset) {
        offset.current = { x: x - fitted.current.x, y: y - fitted.current.y };
      }
      if (!dense) return;
      const next = cullingRegion({ x, y, k }, viewport.current);
      if (sameRegion(lastRegion, next)) return;
      lastRegion = next;
      setRegion(next);
    }
    const unsubscribe = camera.on("change", project);
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      resize({ w: entry.contentRect.width, h: entry.contentRect.height });
      if (entry.contentRect.width && entry.contentRect.height)
        svg.dataset.ready = "true";
    });
    observer.observe(svg);
    return () => {
      observer.disconnect();
      unsubscribe();
      if (offset) offset.current = { x: 0, y: 0 };
    };
  }, [camera, dense, fitted, layer, offset, resize, surface, viewport]);

  return { region: dense ? region : null, simplified };
}
