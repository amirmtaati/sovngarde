"use client";

import { useMemo, useRef, useState } from "react";
import { GraphControls } from "@/components/graph/graph-chrome";
import { useCameraGestures } from "@/components/graph/use-camera-gestures";
import { useGraphCamera } from "@/components/graph/use-graph-camera";
import { useSceneProjection } from "@/components/graph/use-scene-projection";
import { en } from "@/copy/en";
import { centerCamera } from "@/lib/graph/camera-geometry";
import { tierIndex } from "@/lib/graph/explore";
import { galaxyLayout } from "@/lib/graph/galaxy";
import {
  makeGraphContext,
  nextUp,
  roadmapProgress,
} from "@/lib/graph/progress";
import type { RoadmapBundle } from "@/lib/schema/bundles";
import { Breadcrumbs } from "./breadcrumbs";
import { ConstellationRail } from "./constellation-rail";
import { ClusterArt, ClusterCounts } from "./sky-map";
import { SkyLink, useSkyExit, useSkyNavigation } from "./sky-navigation";

export function GalaxyScreen({
  bundle,
  editAction,
}: {
  bundle: RoadmapBundle;
  editAction?: React.ReactNode;
}) {
  const { navigate, cancel, flight } = useSkyNavigation();
  const surface = useRef<SVGSVGElement>(null);
  const world = useRef<SVGGElement>(null);
  const [leaving, setLeaving] = useState<string>();
  const { bounds, clusters } = useMemo(() => galaxyLayout(bundle), [bundle]);
  const fitPoints = useMemo(
    () => [
      { x: 0, y: 0 },
      { x: bounds.w, y: bounds.h },
    ],
    [bounds],
  );
  const base = `/r/${bundle.roadmap.id}`;
  const arrivingFrom =
    flight.current?.to === base
      ? clusters.find(
          ({ group }) => flight.current?.from === `${base}/${group.id}`,
        )
      : undefined;
  const controls = useGraphCamera(
    bounds,
    fitPoints,
    surface,
    arrivingFrom
      ? (_, viewport) => centerCamera(arrivingFrom, 2.4, viewport)
      : undefined,
  );
  useCameraGestures(surface, controls);
  useSceneProjection(surface, world, controls, false);

  const { roadmap, nodes, edges, progress } = bundle;
  const context = makeGraphContext(edges, progress, roadmap.settings.lockMode);
  const { level } = roadmapProgress(nodes, context.progress);
  const next = nextUp(nodes, edges, context);

  useSkyExit((href) => {
    const target = new URL(href, location.origin).pathname;
    const cluster = clusters.find(
      ({ group }) => target === `${base}/${group.id}`,
    );
    const viewport = controls.viewport.current;
    if (!viewport.w || !viewport.h) return;
    if (cluster) {
      const scale = Math.min(viewport.w / 225, viewport.h / 170);
      controls.flyTo(centerCamera(cluster, scale, viewport));
      setLeaving(cluster.group.id);
    } else {
      const fit = controls.fitted.current;
      controls.flyTo(
        centerCamera(
          { x: bounds.w / 2, y: bounds.h / 2 },
          fit.k * 0.65,
          viewport,
        ),
      );
    }
    return () => {
      controls.stop();
      setLeaving(undefined);
    };
  });

  return (
    <main className="graph-page galaxy-page">
      <header className="graph-page-header">
        <div>
          <Breadcrumbs roadmap={roadmap} />
          <h1>{roadmap.title}</h1>
        </div>
        {editAction}
      </header>
      <div className="galaxy-layout">
        <ConstellationRail clusters={clusters} base={base} />
        <section
          className="graph-frame galaxy-map"
          aria-label={en.navigation.galaxy}
        >
          <svg
            ref={surface}
            onPointerDownCapture={() => {
              if (!leaving) return;
              cancel();
            }}
            className="graph-surface"
            aria-label={en.navigation.map}
          >
            <g ref={world}>
              {clusters.map((cluster) => {
                const { group, x, y, level } = cluster;
                const href = `${base}/${group.id}`;
                return (
                  <a
                    key={group.id}
                    href={href}
                    className="galaxy-cluster"
                    aria-label={group.title}
                    data-node-hit={group.id}
                    data-leaving={leaving !== undefined && leaving !== group.id}
                    onFocus={() => {
                      const camera = controls.camera.get();
                      const { w, h } = controls.viewport.current;
                      const cx = camera.x + x * camera.k;
                      const cy = camera.y + y * camera.k;
                      if (cx < 0 || cx > w || cy < 0 || cy > h)
                        controls.focus(cluster, camera.k);
                    }}
                    onClick={(event) => {
                      if (
                        event.metaKey ||
                        event.ctrlKey ||
                        event.shiftKey ||
                        event.altKey ||
                        event.button !== 0
                      )
                        return;
                      event.preventDefault();
                      navigate(href);
                    }}
                  >
                    <title>
                      <ClusterCounts cluster={cluster} />
                    </title>
                    <g transform={`translate(${x} ${y})`}>
                      <g className="map-art cluster-art">
                        <rect
                          className="cluster-target"
                          x="-120"
                          y="-75"
                          width="240"
                          height="154"
                          rx="14"
                        />
                        <g transform="translate(0 -14)">
                          <ClusterArt cluster={cluster} />
                        </g>
                        <text
                          className="cluster-title"
                          textAnchor="middle"
                          y="52"
                        >
                          {group.title.length > 24
                            ? `${group.title.slice(0, 23)}…`
                            : group.title}
                        </text>
                        <text
                          className="cluster-meta"
                          textAnchor="middle"
                          y="70"
                        >
                          {en.explore.level(
                            level,
                            en.explore.tiers[tierIndex(level)],
                          )}
                        </text>
                      </g>
                    </g>
                  </a>
                );
              })}
            </g>
          </svg>
          {!clusters.length && (
            <p className="graph-empty" role="status">
              {en.graph.emptyRoadmap}
            </p>
          )}
          <GraphControls controls={controls} />
          <div className="glass-panel galaxy-plaque">
            <span>
              {en.explore.level(level, en.explore.tiers[tierIndex(level)])}
            </span>
            <progress aria-label={roadmap.title} value={level} max={100} />
            {next && (
              <SkyLink href={`${base}/${next.constellationId}?node=${next.id}`}>
                {en.explore.next} · {next.title}
              </SkyLink>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
