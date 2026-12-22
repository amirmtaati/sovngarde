"use client";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { ClusterArt } from "@/components/navigation/sky-map";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import { moveConstellation } from "@/lib/graph/editor";
import { galaxyLayout } from "@/lib/graph/galaxy";
import type { StructureBundle } from "@/lib/schema/bundles";
import type { Point } from "@/lib/schema/records";
import type { Edit } from "./use-editor-session";

const copy = en.editor;
type Drag = {
  id: string;
  start: Point;
  initial: Point;
  point: Point;
  moved: boolean;
};
export function GalaxyEditorMap({
  structure,
  edit,
  busy,
}: {
  structure: StructureBundle;
  edit: Edit;
  busy: boolean;
}) {
  const router = useRouter();
  const map = useMemo(
    () => galaxyLayout({ ...structure, progress: [] }),
    [structure],
  );
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const [preview, setPreview] = useState<{ id: string; point: Point }>();
  const [zoom, setZoom] = useState(1);
  function point(x: number, y: number): Point {
    const matrix = svg.current?.getScreenCTM();
    const p = matrix
      ? new DOMPoint(x, y).matrixTransform(matrix.inverse())
      : { x: 0, y: 0 };
    return { x: p.x, y: p.y };
  }
  const { bounds, origin, clusters } = map;
  const w = Math.max(bounds.w, 640) * zoom,
    h = Math.max(bounds.h, 440) * zoom;
  const center = { x: origin.x + bounds.w / 2, y: origin.y + bounds.h / 2 };
  return (
    <section className="glass-panel editor-canvas-panel">
      <h2 className="editor-map-title">{en.navigation.galaxy}</h2>
      <p className="editor-hint">{copy.galaxyHint}</p>
      <svg
        ref={svg}
        aria-label={copy.galaxyMap}
        className="editor-surface editor-galaxy-map"
        viewBox={`${center.x - w / 2} ${center.y - h / 2} ${w} ${h}`}
        onPointerMove={(event) => {
          const active = drag.current;
          if (!active) return;
          const p = point(event.clientX, event.clientY);
          active.point = {
            x: active.initial.x + p.x - active.start.x,
            y: active.initial.y + p.y - active.start.y,
          };
          active.moved ||=
            Math.hypot(
              active.point.x - active.initial.x,
              active.point.y - active.initial.y,
            ) > 4;
          if (active.moved) setPreview({ id: active.id, point: active.point });
        }}
        onPointerUp={() => {
          const active = drag.current;
          drag.current = null;
          setPreview(undefined);
          if (active?.moved) {
            suppressClick.current = true;
            void edit((draft) =>
              moveConstellation(draft, active.id, active.point),
            );
          }
        }}
        onPointerCancel={() => {
          drag.current = null;
          setPreview(undefined);
        }}
      >
        {clusters.map((cluster) => {
          const raw = { x: cluster.x + origin.x, y: cluster.y + origin.y };
          const p = preview?.id === cluster.group.id ? preview.point : raw;
          const href = `/r/${structure.roadmap.id}/${cluster.group.id}?mode=edit`;
          return (
            <g key={cluster.group.id} transform={`translate(${p.x} ${p.y})`}>
              <a
                className="editor-galaxy-cluster"
                href={href}
                aria-label={cluster.group.title}
                aria-disabled={busy}
                onPointerDown={(event) => {
                  if (busy || event.button !== 0 || !event.isPrimary) return;
                  suppressClick.current = false;
                  drag.current = {
                    id: cluster.group.id,
                    start: point(event.clientX, event.clientY),
                    initial: raw,
                    point: raw,
                    moved: false,
                  };
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onClick={(event) => {
                  event.preventDefault();
                  if (!busy && !suppressClick.current) router.push(href);
                  suppressClick.current = false;
                }}
                onKeyDown={(event) => {
                  if (busy) return;
                  const directions: Record<string, Point> = {
                    ArrowLeft: { x: -20, y: 0 },
                    ArrowRight: { x: 20, y: 0 },
                    ArrowUp: { x: 0, y: -20 },
                    ArrowDown: { x: 0, y: 20 },
                  };
                  const delta = directions[event.key];
                  if (delta) {
                    event.preventDefault();
                    void edit((draft) =>
                      moveConstellation(draft, cluster.group.id, {
                        x: raw.x + delta.x,
                        y: raw.y + delta.y,
                      }),
                    );
                  }
                }}
              >
                <rect
                  x="-120"
                  y="-75"
                  width="240"
                  height="154"
                  rx="14"
                  className="editor-cluster-target"
                />
                <g className="map-art cluster-art" transform="translate(0 -14)">
                  <ClusterArt cluster={cluster} />
                </g>
                <text textAnchor="middle" y="55" className="cluster-title">
                  {cluster.group.title.length > 24
                    ? `${cluster.group.title.slice(0, 23)}…`
                    : cluster.group.title}
                </text>
              </a>
            </g>
          );
        })}
      </svg>
      <div className="editor-actions">
        <GlassButton
          variant="quiet"
          onClick={() => setZoom((value) => Math.min(3, value * 1.25))}
        >
          {en.graph.zoomOut}
        </GlassButton>
        <GlassButton
          variant="quiet"
          onClick={() => setZoom((value) => Math.max(0.35, value * 0.8))}
        >
          {en.graph.zoomIn}
        </GlassButton>
        <GlassButton variant="quiet" onClick={() => setZoom(1)}>
          {en.graph.fit}
        </GlassButton>
        <GlassButton
          variant="quiet"
          disabled={busy || !Object.keys(structure.roadmap.galaxyLayout).length}
          onClick={() =>
            void edit((draft) => {
              draft.roadmap.galaxyLayout = {};
            })
          }
        >
          {copy.resetGalaxy}
        </GlassButton>
      </div>
      {!clusters.length && <p>{copy.empty}</p>}
    </section>
  );
}
