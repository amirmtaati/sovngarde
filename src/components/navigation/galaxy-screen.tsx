"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { GraphControls } from "@/components/graph/graph-chrome";
import { useCameraGestures } from "@/components/graph/use-camera-gestures";
import { useGraphCamera } from "@/components/graph/use-graph-camera";
import { useSceneProjection } from "@/components/graph/use-scene-projection";
import { en } from "@/copy/en";
import { centerCamera } from "@/lib/graph/camera-geometry";
import { tierIndex } from "@/lib/graph/explore";
import { type GalaxyCluster, galaxyLayout } from "@/lib/graph/galaxy";
import {
  makeGraphContext,
  nextUp,
  roadmapProgress,
} from "@/lib/graph/progress";
import { duration } from "@/lib/motion/tokens";
import type { RoadmapBundle } from "@/lib/schema/bundles";
import { Breadcrumbs } from "./breadcrumbs";
import { ConstellationRail } from "./constellation-rail";
import { ClusterArt, ClusterCounts } from "./sky-map";

export function GalaxyScreen({ bundle }: { bundle: RoadmapBundle }) {
  const router = useRouter();
  const surface = useRef<SVGSVGElement>(null);
  const world = useRef<SVGGElement>(null);
  const navigationTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [leaving, setLeaving] = useState<string>();
  const { bounds, clusters } = useMemo(() => galaxyLayout(bundle), [bundle]);
  const fitPoints = useMemo(
    () => [
      { x: 0, y: 0 },
      { x: bounds.w, y: bounds.h },
    ],
    [bounds],
  );
  const controls = useGraphCamera(bounds, fitPoints, surface);
  useCameraGestures(surface, controls);
  useSceneProjection(surface, world, controls, false);
  useEffect(() => () => clearTimeout(navigationTimer.current), []);

  const { roadmap, nodes, edges, progress } = bundle;
  const base = `/r/${roadmap.id}`;
  const context = makeGraphContext(edges, progress, roadmap.settings.lockMode);
  const { level } = roadmapProgress(nodes, context.progress);
  const next = nextUp(nodes, edges, context);

  function enter(cluster: GalaxyCluster) {
    const href = `${base}/${cluster.group.id}`;
    if (controls.reduced) {
      router.push(href);
      return;
    }
    clearTimeout(navigationTimer.current);
    const scale = Math.min(
      controls.viewport.current.w / 225,
      controls.viewport.current.h / 170,
    );
    controls.flyTo(centerCamera(cluster, scale, controls.viewport.current));
    setLeaving(cluster.group.id);
    navigationTimer.current = setTimeout(() => {
      setLeaving(undefined);
      router.push(href);
    }, duration.slow * 1000);
  }

  return (
    <main className="graph-page galaxy-page">
      <header className="graph-page-header">
        <div>
          <Breadcrumbs roadmap={roadmap} />
          <h1>{roadmap.title}</h1>
        </div>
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
              clearTimeout(navigationTimer.current);
              controls.stop();
              setLeaving(undefined);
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
                      enter(cluster);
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
              <Link href={`${base}/${next.constellationId}?node=${next.id}`}>
                {en.explore.next} · {next.title}
              </Link>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
