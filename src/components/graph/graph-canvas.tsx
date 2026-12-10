"use client";

import {
  type KeyboardEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { en } from "@/copy/en";
import { intersects } from "@/lib/graph/camera-geometry";
import { makeGraphContext, unmetPrereqs } from "@/lib/graph/progress";
import { buildScene, guideStars, type SceneNode } from "@/lib/graph/scene";
import { spatialNeighbor } from "@/lib/graph/spatial-navigation";
import type { RoadmapBundle } from "@/lib/schema/bundles";
import type { Constellation } from "@/lib/schema/records";
import type { DexieRepository } from "@/lib/storage/dexie-repository";
import { EdgePath } from "./edge-path";
import { ExploreCard } from "./explore-card";
import { ExplorePlaque } from "./explore-plaque";
import { GraphControls, GraphLegend } from "./graph-chrome";
import { Minimap } from "./minimap";
import { GraphDefs, NodeGlyph } from "./node-glyph";
import { NodeTarget } from "./node-target";
import { useCameraGestures } from "./use-camera-gestures";
import { useExplore } from "./use-explore";
import { useGraphCamera } from "./use-graph-camera";
import { useHold } from "./use-hold";
import { useSceneProjection } from "./use-scene-projection";

const arrows = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
} as const;

export function GraphCanvas({
  bundle: source,
  repository,
  constellation,
}: {
  bundle: RoadmapBundle;
  repository?: DexieRepository;
  constellation: Constellation;
}) {
  const { bundle, edit, banner, message, advance, undo } = useExplore(
    source,
    repository,
  );
  const hold = useHold(advance);
  const [selected, setSelected] = useState<string | null>(null);
  const [tip, setTip] = useState<string | null>(null);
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
  const shown = scene.byId.get(selected ?? tip ?? "");
  const skill = shown && bundle.nodes.find((n) => n.id === shown.id);
  const blocked = (n: SceneNode) =>
    n.state === "mastered" ||
    (n.state === "locked" && bundle.roadmap.settings.lockMode === "strict");
  function select(id: string | null) {
    setSelected(id);
    setTip(null);
    const url = new URL(location.href);
    if (id) url.searchParams.set("node", id);
    else url.searchParams.delete("node");
    window.history.replaceState(window.history.state, "", url);
    const n = id && scene.byId.get(id);
    if (n) {
      pendingFocus.current = n.id;
      setFocusId(n.id);
      controls.focus(n, undefined, -0.15);
    }
  }
  useEffect(() => {
    const sync = () =>
      setSelected(new URL(location.href).searchParams.get("node"));
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  useEffect(() => {
    setTip(null);
    if (!hoverId || selected) return;
    const timer = setTimeout(
      () => setTip(hoverId),
      surface.current?.dataset.zoom === "detail" ? 0 : 150,
    );
    return () => clearTimeout(timer);
  }, [hoverId, selected]);
  const prereqIds =
    shown?.state === "locked"
      ? unmetPrereqs(
          shown.id,
          makeGraphContext(
            bundle.edges,
            bundle.progress,
            bundle.roadmap.settings.lockMode,
          ),
        ).map((e) => e.from)
      : [];
  const neighbors = new Set(
    scene.edges
      .filter((e) => e.from.id === hoverId || e.to.id === hoverId)
      .flatMap((e) => [e.from.id, e.to.id]),
  );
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
    } else if (event.key === "Enter") {
      event.preventDefault();
      select(node.id);
    } else if (event.key === " ") {
      event.preventDefault();
      if (!event.repeat && !blocked(node)) hold.start(node.id);
    }
  }

  return (
    <section
      onKeyDown={(e) => {
        if (e.key === "Escape" && selected) {
          hold.cancel();
          const n = scene.byId.get(selected);
          select(null);
          if (n) focusNode(n);
        }
      }}
      data-complete={banner === en.explore.done}
      className="graph-frame"
      aria-label={en.graph.canvasLabel(constellation.title)}
    >
      <svg
        onClick={(e) => {
          if (!(e.target as Element).closest("[data-node-hit]")) select(null);
        }}
        onPointerDownCapture={(e) => {
          if (!e.isPrimary) hold.cancel();
        }}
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
                  hot={edge.from.id === hoverId || edge.to.id === hoverId}
                  sweep={
                    edit?.after.status === "mastered" &&
                    edit.nodeId === edge.from.id &&
                    edge.lit
                  }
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
                selected={selected === node.id}
                charging={hold.charging === node.id}
                wake={edit?.unlocked.includes(node.id) ?? false}
                ignite={
                  edit?.nodeId === node.id && edit.after.status === "mastered"
                }
                highlighted={
                  node.id === hoverId ||
                  neighbors.has(node.id) ||
                  focusId === node.id ||
                  selected === node.id
                }
              />
            ))}
          </svg>
          {visible.map((node) => (
            <NodeTarget
              key={node.id}
              node={node}
              prefix={prefix}
              active={active?.id === node.id}
              blocked={blocked(node)}
              hold={hold}
              setFocusId={setFocusId}
              setHoverId={setHoverId}
              select={select}
              onNodeKey={onNodeKey}
            />
          ))}
        </g>
      </svg>
      {!scene.nodes.length && (
        <p className="graph-empty" role="status">
          {en.graph.empty}
        </p>
      )}
      {shown && skill && (
        <ExploreCard
          node={shown}
          skill={skill}
          selected={!!selected}
          blocked={blocked(shown)}
          hold={hold}
          advance={advance}
          close={() => {
            select(null);
            focusNode(shown);
          }}
          prerequisites={bundle.nodes.filter((n) => prereqIds.includes(n.id))}
          select={(n) => {
            if (scene.byId.has(n.id)) select(n.id);
            else if (repository)
              location.assign(
                `/r/${bundle.roadmap.id}/${n.constellationId}?node=${n.id}`,
              );
          }}
        />
      )}
      <ExplorePlaque
        title={constellation.title}
        scene={scene}
        banner={banner}
        message={message}
        canUndo={!!edit}
        undo={undo}
        select={select}
      />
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
