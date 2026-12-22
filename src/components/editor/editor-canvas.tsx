"use client";
import { useId, useMemo } from "react";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import { nearbyAlignment, translateSkills } from "@/lib/graph/editor";
import type {
  Constellation,
  Edge,
  Point,
  SkillNode,
} from "@/lib/schema/records";
import { InlineName } from "./inline-name";
import {
  type CanvasActions,
  type Tool,
  useEditorCanvas,
} from "./use-editor-canvas";
import type { NameAction } from "./use-editor-selection";
import type { Edit } from "./use-editor-session";

export type { Tool } from "./use-editor-canvas";

const copy = en.editor;
const directions: Record<string, Point> = {
  ArrowLeft: { x: -20, y: 0 },
  ArrowRight: { x: 20, y: 0 },
  ArrowUp: { x: 0, y: -20 },
  ArrowDown: { x: 0, y: 20 },
};
type Props = {
  group: Constellation;
  nodes: SkillNode[];
  edges: Edge[];
  tool: Tool;
  selected: string[];
  source?: string;
  selectedEdge?: string;
  snap: boolean;
  grid: boolean;
  disabled: boolean;
  actions: CanvasActions;
  onSelectEdge: (id: string) => void;
  onRename: (id: string) => void;
  nameAction?: NameAction;
  onSaveName: (title: string) => Promise<void>;
  onCancelName: () => void;
  outlinePoints?: readonly Point[];
  edit: Edit;
};

export function EditorCanvas(props: Props) {
  const {
    group,
    nodes,
    edges,
    tool,
    selected,
    source,
    selectedEdge,
    snap,
    grid,
    disabled,
    actions,
    edit,
    outlinePoints,
  } = props;
  const camera = useEditorCanvas({
    group,
    nodes,
    edges,
    tool,
    snap,
    disabled,
    edit,
    actions,
  });
  const { svg, view, preview } = camera;
  const pattern = useId();
  const byId = useMemo(
    () => new Map(nodes.map((node) => [node.id, node])),
    [nodes],
  );
  const moving =
    preview?.kind === "move"
      ? new Set(preview.nodes.map((node) => node.id))
      : new Set<string>();
  const position = (node: SkillNode): Point =>
    preview?.kind === "move" && moving.has(node.id)
      ? { x: node.x + preview.delta.x, y: node.y + preview.delta.y }
      : node;
  const selectedNodes = nodes
    .filter((node) => selected.includes(node.id))
    .map(position);
  const groupBox =
    selectedNodes.length > 1
      ? {
          x: Math.min(...selectedNodes.map((node) => node.x)) - 42,
          y: Math.min(...selectedNodes.map((node) => node.y)) - 42,
          w:
            Math.max(...selectedNodes.map((node) => node.x)) -
            Math.min(...selectedNodes.map((node) => node.x)) +
            84,
          h:
            Math.max(...selectedNodes.map((node) => node.y)) -
            Math.min(...selectedNodes.map((node) => node.y)) +
            84,
        }
      : undefined;
  const cull = nodes.length > 150 && !camera.panning;
  const guideAnchor =
    preview?.kind === "move" && preview.moved
      ? position(preview.anchor)
      : undefined;
  const guides = guideAnchor
    ? nearbyAlignment(
        guideAnchor,
        nodes.filter((node) => !moving.has(node.id)),
        8 / camera.scale(),
      )
    : undefined;
  const visible = (p: Point) =>
    !cull ||
    (p.x >= view.x - 150 &&
      p.y >= view.y - 150 &&
      p.x <= view.x + view.w + 150 &&
      p.y <= view.y + view.h + 150);
  const ghost = preview?.kind === "connect" ? preview : undefined;
  const radius = Math.max(44, view.w / 24);
  const outline = outlinePoints ?? group.outline.map(([x, y]) => ({ x, y }));
  return (
    <>
      <div className="editor-canvas-wrap">
        <svg
          ref={svg}
          className="editor-surface"
          aria-label={copy.graph}
          viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          data-tool={tool}
          onPointerDown={camera.down}
          onPointerMove={camera.move}
          onPointerUp={camera.finish}
          onPointerCancel={camera.cancel}
          onDoubleClick={(event) => {
            if (
              !disabled &&
              tool === "select" &&
              !actions.onOutlinePoint &&
              !(event.target instanceof Element && event.target.closest("a"))
            ) {
              const point = camera.point(event.clientX, event.clientY);
              const closest = nodes.reduce<SkillNode | undefined>(
                (current, node) => {
                  const distance = Math.hypot(
                    node.x - point.x,
                    node.y - point.y,
                  );
                  return distance <= 22 / camera.scale() &&
                    (!current ||
                      distance <
                        Math.hypot(current.x - point.x, current.y - point.y))
                    ? node
                    : current;
                },
                undefined,
              );
              if (closest) props.onRename(closest.id);
              else actions.onAdd(point, undefined, event.altKey);
            }
          }}
        >
          <defs>
            <pattern
              id={pattern}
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
            fill={grid ? `url(#${pattern})` : "none"}
          />
          {outline.length > 0 && (
            <polyline
              className="editor-outline"
              points={outline.map((p) => `${p.x},${p.y}`).join(" ")}
              data-editing={Boolean(outlinePoints)}
            />
          )}
          {edges.map((edge) => {
            const from = byId.get(edge.from),
              to = byId.get(edge.to);
            if (!from || !to) return null;
            const a = position(from),
              b = position(to);
            if (
              cull &&
              !visible(a) &&
              !visible(b) &&
              !(
                Math.max(a.x, b.x) >= view.x &&
                Math.min(a.x, b.x) <= view.x + view.w &&
                Math.max(a.y, b.y) >= view.y &&
                Math.min(a.y, b.y) <= view.y + view.h
              )
            )
              return null;
            return (
              <a
                key={edge.id}
                href={`?mode=edit&edge=${edge.id}`}
                aria-label={copy.connectionLabel(from.title, to.title)}
                aria-current={edge.id === selectedEdge ? "true" : undefined}
                className="editor-edge-link"
                data-selected={edge.id === selectedEdge}
                onPointerDown={(event) => {
                  if (tool === "select" && !disabled && !actions.onOutlinePoint)
                    event.stopPropagation();
                }}
                onClick={(event) => {
                  event.preventDefault();
                  if (tool === "select" && !disabled && !actions.onOutlinePoint)
                    props.onSelectEdge(edge.id);
                }}
              >
                <line
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  className="editor-edge"
                  data-kind={edge.kind}
                />
                <line
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  className="editor-edge-hit"
                />
              </a>
            );
          })}
          {guideAnchor && guides?.x && (
            <line
              className="editor-alignment-guide"
              x1={guides.x.x}
              x2={guides.x.x}
              y1={Math.min(guideAnchor.y, guides.x.y) - 80}
              y2={Math.max(guideAnchor.y, guides.x.y) + 80}
            />
          )}
          {guideAnchor && guides?.y && (
            <line
              className="editor-alignment-guide"
              x1={Math.min(guideAnchor.x, guides.y.x) - 80}
              x2={Math.max(guideAnchor.x, guides.y.x) + 80}
              y1={guides.y.y}
              y2={guides.y.y}
            />
          )}
          {groupBox && (
            <rect
              className="editor-selection-box"
              x={groupBox.x}
              y={groupBox.y}
              width={groupBox.w}
              height={groupBox.h}
              rx="10"
            />
          )}
          {nodes.map((node) => {
            const p = position(node);
            if (!visible(p) && !selected.includes(node.id)) return null;
            const isSelected = selected.includes(node.id);
            const isTarget = ghost?.target?.id === node.id;
            return (
              <g
                key={node.id}
                transform={`translate(${p.x} ${p.y})`}
                className="editor-node"
                data-node-id={node.id}
              >
                <a
                  href={`?mode=edit&node=${node.id}`}
                  aria-label={node.title}
                  aria-current={isSelected ? "true" : undefined}
                  tabIndex={0}
                  className="editor-star"
                  data-selected={isSelected || source === node.id}
                  data-target={
                    isTarget ? (ghost.issue ? "invalid" : "valid") : undefined
                  }
                  onClick={(event) => {
                    event.preventDefault();
                    if (!disabled && event.detail === 0)
                      actions.onChoose(node.id, event.shiftKey);
                  }}
                  onPointerDown={(event) => camera.startNode(event, node)}
                  onDoubleClick={(event) => {
                    event.stopPropagation();
                    if (tool === "select" && !actions.onOutlinePoint)
                      props.onRename(node.id);
                  }}
                  onKeyDown={(event) => {
                    if (disabled) return;
                    if (event.key === "Enter" && event.shiftKey) {
                      event.preventDefault();
                      props.onRename(node.id);
                      return;
                    }
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      actions.onChoose(node.id, event.shiftKey);
                      return;
                    }
                    const delta = directions[event.key];
                    if (delta && tool === "select") {
                      event.preventDefault();
                      const factor = event.shiftKey ? 10 : 1;
                      void edit((draft) =>
                        translateSkills(
                          draft,
                          isSelected ? selected : [node.id],
                          { x: delta.x * factor, y: delta.y * factor },
                          snap && !event.altKey,
                          node.id,
                        ),
                      );
                    }
                  }}
                >
                  <circle r={radius} fill="transparent" />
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
                {(tool === "select" || tool === "connect") &&
                  !outlinePoints && (
                    <a
                      href={`?mode=edit&node=${node.id}`}
                      className="editor-connect-handle"
                      aria-label={copy.connectionHandle(node.title)}
                      onPointerDown={(event) =>
                        camera.startConnection(event, node)
                      }
                      onClick={(event) => {
                        event.preventDefault();
                        if (event.detail === 0 && !disabled) {
                          actions.onStartConnect(node.id);
                        }
                      }}
                    >
                      <circle
                        cx={radius * 0.83}
                        cy={-radius * 0.65}
                        r={Math.max(14, radius * 0.24)}
                        className="editor-handle-circle"
                      />
                      <path
                        d={`M${radius * 0.83 - 6} ${-radius * 0.65}h12 M${radius * 0.83} ${-radius * 0.65 - 6}v12`}
                        className="editor-handle-mark"
                      />
                    </a>
                  )}
              </g>
            );
          })}
          {ghost && (
            <line
              className="editor-ghost-edge"
              data-invalid={Boolean(ghost.issue)}
              x1={ghost.from.x}
              y1={ghost.from.y}
              x2={ghost.target?.x ?? ghost.point.x}
              y2={ghost.target?.y ?? ghost.point.y}
            />
          )}
          {preview?.kind === "marquee" && (
            <rect
              className="editor-marquee"
              x={Math.min(preview.start.x, preview.end.x)}
              y={Math.min(preview.start.y, preview.end.y)}
              width={Math.abs(preview.end.x - preview.start.x)}
              height={Math.abs(preview.end.y - preview.start.y)}
            />
          )}
        </svg>
        {ghost?.issue && (
          <p className="editor-connection-tooltip" role="status">
            {ghost.issue}
          </p>
        )}
        {props.nameAction && (
          <InlineName
            key={
              props.nameAction.id ??
              `${props.nameAction.point.x},${props.nameAction.point.y}`
            }
            action={props.nameAction}
            busy={disabled}
            onSave={props.onSaveName}
            onCancel={props.onCancelName}
          />
        )}
      </div>
      <div className="editor-actions editor-camera">
        <GlassButton variant="quiet" onClick={() => camera.zoom(1.25)}>
          {en.graph.zoomOut}
        </GlassButton>
        <GlassButton variant="quiet" onClick={() => camera.zoom(0.8)}>
          {en.graph.zoomIn}
        </GlassButton>
        <GlassButton variant="quiet" onClick={camera.fit}>
          {en.graph.fit}
        </GlassButton>
      </div>
    </>
  );
}
