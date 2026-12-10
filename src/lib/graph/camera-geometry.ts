import type { Point } from "../schema/records";

export type Extent = { w: number; h: number };
export type Camera = Point & { k: number };
export type WorldRect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export const minZoom = 0.25;
export const maxZoom = 3;

const clamp = (value: number, lower: number, upper: number) =>
  Math.max(lower, Math.min(upper, value));

export function clampCamera(
  camera: Camera,
  viewport: Extent,
  world: Extent,
): Camera {
  const k = clamp(camera.k, minZoom, maxZoom);
  function constrain(offset: number, view: number, size: number) {
    const overlap = Math.min(size * 0.2, view);
    return clamp(offset, overlap - size, view - overlap);
  }
  return {
    k,
    x: constrain(camera.x, viewport.w, world.w * k),
    y: constrain(camera.y, viewport.h, world.h * k),
  };
}

export function zoomAt(camera: Camera, center: Point, scale: number): Camera {
  const k = clamp(scale, minZoom, maxZoom);
  const world = worldPoint(camera, center);
  return { k, x: center.x - world.x * k, y: center.y - world.y * k };
}

export function worldPoint(camera: Camera, screen: Point): Point {
  return {
    x: (screen.x - camera.x) / camera.k,
    y: (screen.y - camera.y) / camera.k,
  };
}

export function centerCamera(
  point: Point,
  scale: number,
  viewport: Extent,
): Camera {
  const k = clamp(scale, minZoom, maxZoom);
  return {
    k,
    x: viewport.w / 2 - point.x * k,
    y: viewport.h / 2 - point.y * k,
  };
}

export function fitCamera(
  viewport: Extent,
  points: readonly Point[],
  world: Extent,
): Camera {
  let left = world.w / 2;
  let right = left;
  let top = world.h / 2;
  let bottom = top;
  for (const point of points) {
    left = Math.min(left, point.x);
    right = Math.max(right, point.x);
    top = Math.min(top, point.y);
    bottom = Math.max(bottom, point.y);
  }
  const gutterX = Math.min(105, viewport.w * 0.14);
  const gutterY = Math.min(76, viewport.h * 0.13);
  const k = Math.min(
    (viewport.w - gutterX * 2) / Math.max(100, right - left),
    (viewport.h - gutterY * 2) / Math.max(100, bottom - top),
    1.15,
  );
  return clampCamera(
    centerCamera({ x: (left + right) / 2, y: (top + bottom) / 2 }, k, viewport),
    viewport,
    world,
  );
}

export function visibleWorld(camera: Camera, viewport: Extent): WorldRect {
  const start = worldPoint(camera, { x: 0, y: 0 });
  const end = worldPoint(camera, { x: viewport.w, y: viewport.h });
  return { left: start.x, top: start.y, right: end.x, bottom: end.y };
}

export function cullingRegion(camera: Camera, viewport: Extent): WorldRect {
  const size = 160;
  const { left, right, top, bottom } = visibleWorld(camera, viewport);
  const margin = 96 / camera.k;
  return {
    left: Math.floor((left - margin) / size) * size,
    top: Math.floor((top - margin) / size) * size,
    right: Math.ceil((right + margin) / size) * size,
    bottom: Math.ceil((bottom + margin) / size) * size,
  };
}

export function intersects(a: WorldRect, b: WorldRect) {
  return (
    a.left <= b.right &&
    a.right >= b.left &&
    a.top <= b.bottom &&
    a.bottom >= b.top
  );
}

export function zoomBand(k: number) {
  if (k < 0.5) return "distant";
  if (k <= 1.2) return "medium";
  return "detail";
}
