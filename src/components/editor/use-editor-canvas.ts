"use client";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import {
  connectionIssue,
  selectionTranslation,
  skillsInRectangle,
  translateSkills,
} from "@/lib/graph/editor";
import type {
  Constellation,
  Edge,
  Point,
  SkillNode,
} from "@/lib/schema/records";
import type { Edit } from "./use-editor-session";

export type Tool = "select" | "add" | "connect" | "pan";
type View = { x: number; y: number; w: number; h: number };
type Drag =
  | {
      kind: "move";
      start: Point;
      anchor: SkillNode;
      nodes: SkillNode[];
      delta: Point;
      moved: boolean;
    }
  | { kind: "marquee"; start: Point; end: Point; additive: boolean }
  | { kind: "pan"; screen: Point; initial: View; current: View; scale: number }
  | {
      kind: "connect";
      from: SkillNode;
      start: Point;
      point: Point;
      target?: SkillNode;
      issue?: string;
      moved: boolean;
    };
type Preview = Exclude<Drag, { kind: "pan" }>;
export type CanvasActions = {
  onChoose: (
    id: string,
    additive?: boolean,
    preserve?: boolean,
  ) => string[] | undefined;
  onSelect: (ids: string[], additive?: boolean) => void;
  onAdd: (point: Point, from?: string, bypassSnap?: boolean) => void;
  onConnect: (from: string, to: string) => void;
  onStartConnect: (id: string) => void;
  onOutlinePoint?: (point: Point) => void;
};

export function useEditorCanvas({
  group,
  nodes,
  edges,
  tool,
  snap,
  disabled,
  edit,
  actions,
}: {
  group: Constellation;
  nodes: SkillNode[];
  edges: Edge[];
  tool: Tool;
  snap: boolean;
  disabled: boolean;
  edit: Edit;
  actions: CanvasActions;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const gesture = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<Preview>();
  const [camera, setCamera] = useState<View>();
  const [panning, setPanning] = useState(false);
  const space = useRef(false);
  const fitted = {
    x: -80,
    y: -80,
    w: group.bounds.w + 160,
    h: group.bounds.h + 160,
  };
  const view = camera ?? fitted;
  const scale = () => Math.max(0.001, svg.current?.getScreenCTM()?.a ?? 0.5);
  function point(clientX: number, clientY: number): Point {
    const matrix = svg.current?.getScreenCTM();
    const p = matrix
      ? new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
      : { x: 0, y: 0 };
    return { x: p.x, y: p.y };
  }
  function zoom(
    factor: number,
    at: Point = { x: view.x + view.w / 2, y: view.y + view.h / 2 },
  ) {
    const w = Math.max(fitted.w / 6, Math.min(fitted.w * 2, view.w * factor));
    const ratio = w / view.w;
    const h = view.h * ratio;
    setCamera({
      x: at.x - (at.x - view.x) * ratio,
      y: at.y - (at.y - view.y) * ratio,
      w,
      h,
    });
  }
  useEffect(() => {
    const element = svg.current;
    function wheel(event: WheelEvent) {
      if (disabled || gesture.current) return;
      event.preventDefault();
      zoom(
        Math.exp(Math.min(180, Math.max(-180, event.deltaY)) * 0.002),
        point(event.clientX, event.clientY),
      );
    }
    function keyDown(event: KeyboardEvent) {
      if (
        event.code !== "Space" ||
        (event.target instanceof Element &&
          event.target.closest(
            "a,button,input,textarea,select,[contenteditable]",
          ))
      )
        return;
      event.preventDefault();
      space.current = true;
    }
    function release() {
      space.current = false;
    }
    element?.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", release);
    return () => {
      element?.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", release);
    };
  });

  function capture(event: PointerEvent<Element>) {
    svg.current?.setPointerCapture(event.pointerId);
  }
  function down(event: PointerEvent<SVGSVGElement>) {
    if (disabled || event.button !== 0 || !event.isPrimary) return;
    const p = point(event.clientX, event.clientY);
    if (actions.onOutlinePoint) {
      actions.onOutlinePoint(p);
      return;
    }
    if (tool === "pan" || space.current) {
      setPanning(true);
      gesture.current = {
        kind: "pan",
        screen: { x: event.clientX, y: event.clientY },
        initial: view,
        current: view,
        scale: scale(),
      };
      capture(event);
    } else if (tool === "add") actions.onAdd(p, undefined, event.altKey);
    else if (tool === "select") {
      const current: Drag = {
        kind: "marquee",
        start: p,
        end: p,
        additive: event.shiftKey,
      };
      gesture.current = current;
      setPreview(current);
      capture(event);
    }
  }
  function startNode(event: PointerEvent<Element>, node: SkillNode) {
    if (
      disabled ||
      event.button !== 0 ||
      !event.isPrimary ||
      tool === "pan" ||
      tool === "add" ||
      space.current ||
      actions.onOutlinePoint
    )
      return;
    event.stopPropagation();
    const ids = actions.onChoose(node.id, event.shiftKey, true);
    if (tool === "select" && !event.shiftKey && ids?.length) {
      gesture.current = {
        kind: "move",
        start: point(event.clientX, event.clientY),
        anchor: node,
        nodes: nodes.filter((node) => ids.includes(node.id)),
        delta: { x: 0, y: 0 },
        moved: false,
      };
      capture(event);
    }
  }
  function startConnection(event: PointerEvent<Element>, node: SkillNode) {
    if (disabled || event.button !== 0 || !event.isPrimary) return;
    event.stopPropagation();
    event.preventDefault();
    gesture.current = {
      kind: "connect",
      from: node,
      start: point(event.clientX, event.clientY),
      point: point(event.clientX, event.clientY),
      moved: false,
    };
    capture(event);
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    const active = gesture.current;
    if (!active) return;
    const p = point(event.clientX, event.clientY);
    if (active.kind === "pan") {
      active.current = {
        ...active.initial,
        x: active.initial.x - (event.clientX - active.screen.x) / active.scale,
        y: active.initial.y - (event.clientY - active.screen.y) / active.scale,
      };
      // Avoid React camera updates during pointer movement.
      svg.current?.setAttribute(
        "viewBox",
        `${active.current.x} ${active.current.y} ${active.current.w} ${active.current.h}`,
      );
      return;
    }
    if (active.kind === "move") {
      const delta = { x: p.x - active.start.x, y: p.y - active.start.y };
      active.moved ||= Math.hypot(delta.x, delta.y) * scale() > 3;
      active.delta = selectionTranslation(
        active.nodes,
        active.anchor,
        delta,
        group.bounds,
        snap && !event.altKey,
      );
    } else if (active.kind === "marquee") active.end = p;
    else {
      active.moved ||=
        Math.hypot(p.x - active.start.x, p.y - active.start.y) * scale() > 3;
      active.point = p;
      active.target = nodes.reduce<SkillNode | undefined>((closest, node) => {
        const distance = Math.hypot(node.x - p.x, node.y - p.y);
        return distance <= 28 / scale() &&
          (!closest || distance < Math.hypot(closest.x - p.x, closest.y - p.y))
          ? node
          : closest;
      }, undefined);
      active.issue =
        active.target &&
        connectionIssue(nodes, edges, active.from.id, active.target.id);
    }
    setPreview({ ...active });
  }
  function finish(event: PointerEvent<SVGSVGElement>) {
    const active = gesture.current;
    gesture.current = null;
    setPreview(undefined);
    setPanning(false);
    if (!active) return;
    if (active.kind === "pan") setCamera(active.current);
    else if (active.kind === "move") {
      if (active.moved)
        void edit((draft) =>
          translateSkills(
            draft,
            active.nodes.map((node) => node.id),
            active.delta,
            false,
            active.anchor.id,
          ),
        );
      else actions.onSelect([active.anchor.id]);
    } else if (active.kind === "marquee")
      actions.onSelect(
        skillsInRectangle(nodes, active.start, active.end),
        active.additive,
      );
    else if (active.moved) {
      if (active.target) actions.onConnect(active.from.id, active.target.id);
      else actions.onAdd(active.point, active.from.id, event.altKey);
    } else actions.onStartConnect(active.from.id);
  }
  function cancel() {
    const active = gesture.current;
    gesture.current = null;
    setPreview(undefined);
    setPanning(false);
    if (active?.kind === "pan") {
      const v = active.initial;
      svg.current?.setAttribute("viewBox", `${v.x} ${v.y} ${v.w} ${v.h}`);
    }
  }
  return {
    svg,
    view,
    preview,
    panning,
    scale,
    point,
    zoom,
    fit: () => setCamera(undefined),
    down,
    move,
    finish,
    cancel,
    startNode,
    startConnection,
  };
}
