"use client";

import { useEffect, useState } from "react";
import {
  SkyLink,
  useSkyNavigation,
} from "@/components/navigation/sky-navigation";
import { en } from "@/copy/en";
import type { GalaxyCluster } from "@/lib/graph/galaxy";

export function ConstellationRail({
  clusters,
  base,
  current,
}: {
  clusters: GalaxyCluster[];
  base: string;
  current?: string;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const { navigate: fly } = useSkyNavigation();
  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        document.querySelector("[role=dialog]")
      )
        return;
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          event.target.closest("input,textarea,select"))
      )
        return;
      const key = event.key.toLowerCase();
      let destination: string | undefined;
      if (key === "o") destination = "/";
      if (
        (key === "g" ||
          (key === "escape" &&
            !new URLSearchParams(location.search).has("node"))) &&
        current
      )
        destination = base;
      if (key === "[" || key === "]") {
        const index = clusters.findIndex(
          (cluster) => cluster.group.id === current,
        );
        const target = clusters[index + (key === "[" ? -1 : 1)];
        if (target) destination = `${base}/${target.group.id}`;
      }
      if (destination) {
        event.preventDefault();
        fly(destination);
      }
    }
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, [base, clusters, current, fly]);
  if (!clusters.length) return null;
  return (
    <aside
      className="glass-panel constellation-rail"
      data-collapsed={collapsed}
    >
      <button
        type="button"
        onClick={() => setCollapsed((value) => !value)}
        aria-label={
          collapsed ? en.navigation.expandRail : en.navigation.collapseRail
        }
      >
        <span aria-hidden="true">{collapsed ? "☰" : "≡"}</span>
        <span>{en.graph.constellations}</span>
      </button>
      <nav aria-label={en.graph.constellations}>
        {clusters.map(({ group, level }) => (
          <SkyLink
            key={group.id}
            href={`${base}/${group.id}`}
            aria-current={current === group.id ? "page" : undefined}
            aria-label={en.navigation.clusterLabel(group.title, level)}
            title={group.title}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="8" />
              <circle
                cx="12"
                cy="12"
                r="8"
                pathLength="100"
                strokeDasharray={`${level} 100`}
              />
            </svg>
            <span>{group.title}</span>
          </SkyLink>
        ))}
      </nav>
    </aside>
  );
}
