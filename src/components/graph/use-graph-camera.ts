"use client";

import { animate } from "motion";
import { useMotionValue } from "motion/react";
import {
  type RefObject,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
} from "react";
import {
  type Camera,
  centerCamera,
  clampCamera,
  type Extent,
  fitCamera,
  zoomAt,
} from "@/lib/graph/camera-geometry";
import { duration, spring } from "@/lib/motion/tokens";
import { useMotionPrefs } from "@/lib/motion/use-motion-prefs";
import type { Point } from "@/lib/schema/records";

export function useGraphCamera(
  world: Extent,
  points: readonly Point[],
  surface: RefObject<SVGSVGElement | null>,
  arrival?: (fitted: Camera, viewport: Extent) => Camera,
) {
  const camera = useMotionValue<Camera>({ x: 0, y: 0, k: 1 });
  const viewport = useRef<Extent>({ w: 0, h: 0 });
  const fitted = useRef(camera.get());
  const initialArrival = useRef(arrival);
  const { reduced } = useMotionPrefs();
  const active = useRef<ReturnType<typeof animate> | null>(null);
  const fade = useRef<Animation | null>(null);
  const stop = useCallback(() => {
    active.current?.stop();
    active.current = null;
    fade.current?.cancel();
    fade.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  const move = useCallback(
    (target: Camera) => {
      camera.set(clampCamera(target, viewport.current, world));
    },
    [camera, world],
  );

  const flyTo = useCallback(
    (target: Camera) => {
      stop();
      const destination = clampCamera(target, viewport.current, world);
      const origin = camera.get();
      if (reduced) {
        move(destination);
        fade.current =
          surface.current?.animate([{ opacity: 0.8 }, { opacity: 1 }], {
            duration: duration.fast * 1000,
            easing: "ease-out",
          }) ?? null;
        return;
      }
      active.current = animate(0, 1, {
        ...spring.camera,
        onComplete: () => move(destination),
        onUpdate: (step) =>
          move({
            x: origin.x + (destination.x - origin.x) * step,
            y: origin.y + (destination.y - origin.y) * step,
            k: origin.k + (destination.k - origin.k) * step,
          }),
      });
    },
    [camera, move, reduced, stop, surface, world],
  );

  const resize = useCallback(
    (size: Extent) => {
      if (!size.w || !size.h) return;
      const previous = viewport.current;
      const initialized = Boolean(previous.w && previous.h);
      const current = camera.get();
      viewport.current = size;
      fitted.current = fitCamera(size, points, world);
      stop();
      if (!initialized && initialArrival.current && !reduced) {
        move(initialArrival.current(fitted.current, size));
        initialArrival.current = undefined;
        flyTo(fitted.current);
        return;
      }
      move(
        initialized
          ? {
              ...current,
              x: current.x + (size.w - previous.w) / 2,
              y: current.y + (size.h - previous.h) / 2,
            }
          : fitted.current,
      );
    },
    [camera, flyTo, move, points, reduced, stop, world],
  );

  function fit() {
    flyTo(fitted.current);
  }

  const fitFromPalette = useEffectEvent(() => flyTo(fitted.current));
  useEffect(() => {
    const onFit = () => fitFromPalette();
    window.addEventListener("sovngarde:fit", onFit);
    return () => window.removeEventListener("sovngarde:fit", onFit);
  }, []);

  function focus(
    point: Point,
    scale = Math.max(camera.get().k, 1.3),
    offset = 0,
    verticalOffset = 0,
  ) {
    const target = centerCamera(point, scale, viewport.current);
    flyTo({
      ...target,
      x: target.x + viewport.current.w * offset,
      y: target.y + viewport.current.h * verticalOffset,
    });
  }

  function zoomBy(factor: number) {
    const { w, h } = viewport.current;
    const current = camera.get();
    flyTo(zoomAt(current, { x: w / 2, y: h / 2 }, current.k * factor));
  }

  return {
    camera,
    viewport,
    fitted,
    reduced,
    stop,
    move,
    flyTo,
    resize,
    fit,
    focus,
    zoomBy,
  };
}

export type GraphCamera = ReturnType<typeof useGraphCamera>;
