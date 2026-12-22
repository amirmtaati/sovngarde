"use client";
import { type PointerEvent, useRef, useState } from "react";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import { constrainPoint, moveSkill } from "@/lib/graph/editor";
import type {
  Constellation,
  Edge,
  Point,
  SkillNode,
} from "@/lib/schema/records";
import type { Edit } from "./use-editor-session";

export type Tool = "select" | "add" | "connect" | "pan";
type Drag = {
  id: string;
  start: Point;
  initial: Point;
  point: Point;
  moved: boolean;
};
type View = { x: number; y: number; w: number; h: number };

export function EditorCanvas({
  group,
  nodes,
  edges,
  tool,
  selected,
  source,
  disabled,
  onChoose,
  onAdd,
  edit,
}: {
  group: Constellation;
  nodes: SkillNode[];
  edges: Edge[];
  tool: Tool;
  selected?: string;
  source?: string;
  disabled: boolean;
  onChoose: (id: string) => void;
  onAdd: (point: Point) => void;
  edit: Edit;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const pan = useRef<{ start: Point; initial: View } | null>(null);
  const [preview, setPreview] = useState<{ id: string; point: Point }>();
  const [camera, setCamera] = useState<View>();
  const fitted = {
    x: -80,
    y: -80,
    w: group.bounds.w + 160,
    h: group.bounds.h + 160,
  };
  const view = camera ?? fitted;
  function point(event: PointerEvent<Element>): Point {
    const matrix = svg.current?.getScreenCTM();
    const p = matrix
      ? new DOMPoint(event.clientX, event.clientY).matrixTransform(
          matrix.inverse(),
        )
      : { x: 0, y: 0 };
    return { x: p.x, y: p.y };
  }
  function position(node: SkillNode) {
    return preview?.id === node.id ? preview.point : node;
  }
  const byId = new Map(nodes.map((node) => [node.id, node]));
  function zoom(factor: number) {
    const w = Math.max(fitted.w / 6, Math.min(fitted.w * 2, view.w * factor));
    const h = (w * view.h) / view.w;
    setCamera({
      x: view.x + (view.w - w) / 2,
      y: view.y + (view.h - h) / 2,
      w,
      h,
    });
  }
  return (
    <>
      <svg
        ref={svg}
        className="editor-surface"
        aria-label={en.editor.graph}
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        data-tool={tool}
        onPointerDown={(event) => {
          if (disabled || event.button !== 0) return;
          if (tool === "add") onAdd(point(event));
          else if (tool === "pan") {
            pan.current = { start: point(event), initial: view };
            event.currentTarget.setPointerCapture(event.pointerId);
          }
        }}
        onPointerMove={(event) => {
          const current = drag.current;
          if (current) {
            const p = point(event);
            current.moved ||=
              Math.hypot(p.x - current.start.x, p.y - current.start.y) > 5;
            current.point = constrainPoint(
              {
                x: current.initial.x + p.x - current.start.x,
                y: current.initial.y + p.y - current.start.y,
              },
              group.bounds,
              true,
            );
            if (current.moved)
              setPreview({ id: current.id, point: current.point });
          } else if (pan.current) {
            const rect = svg.current?.getBoundingClientRect();
            if (!rect) return;
            const p = point(event);
            setCamera({
              ...view,
              x: view.x + pan.current.start.x - p.x,
              y: view.y + pan.current.start.y - p.y,
            });
          }
        }}
        onPointerUp={() => {
          const current = drag.current;
          drag.current = null;
          pan.current = null;
          setPreview(undefined);
          if (current?.moved)
            void edit((draft) => moveSkill(draft, current.id, current.point));
        }}
        onPointerCancel={() => {
          drag.current = null;
          pan.current = null;
          setPreview(undefined);
        }}
      >
        <defs>
          <pattern
            id="editor-grid"
            width="100"
            height="100"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="0" cy="0" r="3" fill="var(--text-3)" opacity=".35" />
          </pattern>
        </defs>
        <rect
          x="0"
          y="0"
          width={group.bounds.w}
          height={group.bounds.h}
          className="editor-grid"
          fill="url(#editor-grid)"
        />
        {edges.map((edge) => {
          const from = byId.get(edge.from);
          const to = byId.get(edge.to);
          if (!from || !to) return null;
          const a = position(from);
          const b = position(to);
          return (
            <line
              key={edge.id}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              className="editor-edge"
              data-kind={edge.kind}
            />
          );
        })}
        {nodes.map((node) => {
          const p = position(node);
          return (
            <g key={node.id} transform={`translate(${p.x} ${p.y})`}>
              <a
                href={`?mode=edit&node=${node.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  if (!disabled && event.detail === 0) onChoose(node.id);
                }}
                aria-label={node.title}
                aria-current={selected === node.id ? "true" : undefined}
                tabIndex={0}
                className="editor-star"
                data-selected={selected === node.id || source === node.id}
                onPointerDown={(event) => {
                  if (
                    disabled ||
                    event.button !== 0 ||
                    tool === "pan" ||
                    tool === "add"
                  )
                    return;
                  event.stopPropagation();
                  onChoose(node.id);
                  if (tool === "select") {
                    drag.current = {
                      id: node.id,
                      start: point(event),
                      initial: node,
                      point: node,
                      moved: false,
                    };
                    event.currentTarget.setPointerCapture(event.pointerId);
                  }
                }}
                onKeyDown={(event) => {
                  if (disabled) return;
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onChoose(node.id);
                  }
                  const directions: Record<string, Point> = {
                    ArrowLeft: { x: -20, y: 0 },
                    ArrowRight: { x: 20, y: 0 },
                    ArrowUp: { x: 0, y: -20 },
                    ArrowDown: { x: 0, y: 20 },
                  };
                  const delta = directions[event.key];
                  if (delta && tool === "select") {
                    event.preventDefault();
                    const scale = event.shiftKey ? 10 : 1;
                    void edit((draft) =>
                      moveSkill(draft, node.id, {
                        x: node.x + delta.x * scale,
                        y: node.y + delta.y * scale,
                      }),
                    );
                  }
                }}
              >
                <circle r={Math.max(44, view.w / 24)} fill="transparent" />
                <circle r="33" className="editor-selection" />
                <path
                  d="M0 -24 L6 -6 L24 0 L6 6 L0 24 L-6 6 L-24 0 L-6 -6 Z"
                  className="editor-star-core"
                />
                <text y="53" textAnchor="middle">
                  {node.title.length > 28
                    ? `${node.title.slice(0, 27)}…`
                    : node.title}
                </text>
              </a>
            </g>
          );
        })}
      </svg>
      <div className="editor-actions editor-camera">
        <GlassButton variant="quiet" onClick={() => zoom(1.25)}>
          {en.graph.zoomOut}
        </GlassButton>
        <GlassButton variant="quiet" onClick={() => zoom(0.8)}>
          {en.graph.zoomIn}
        </GlassButton>
        <GlassButton variant="quiet" onClick={() => setCamera(undefined)}>
          {en.graph.fit}
        </GlassButton>
      </div>
    </>
  );
}
