"use client";

import { liveQuery } from "dexie";
import { useEffect, useState } from "react";
import { RoadmapArt } from "@/components/navigation/sky-map";
import { SkyLink } from "@/components/navigation/sky-navigation";
import { en } from "@/copy/en";
import { galaxyLayout } from "@/lib/graph/galaxy";
import { roadmapProgress } from "@/lib/graph/progress";
import type { RoadmapBundle } from "@/lib/schema/bundles";
import { UpdateRequiredError } from "@/lib/schema/migrations";
import { SovngardeDatabase } from "@/lib/storage/database";
import { DexieRepository } from "@/lib/storage/dexie-repository";
import { CreateRoadmap } from "./create-roadmap";
import { RoadmapActions } from "./roadmap-actions";

type LibraryState =
  | { kind: "loading" | "unavailable" | "update" }
  | { kind: "ready"; roadmaps: RoadmapBundle[]; repository: DexieRepository };

export function RoadmapLibrary() {
  const [state, setState] = useState<LibraryState>({ kind: "loading" });
  const copy = en.library;
  useEffect(() => {
    const database = new SovngardeDatabase();
    const repository = new DexieRepository(database);
    const subscription = liveQuery(async () => {
      const library = await repository.listRoadmaps();
      return (
        await Promise.all(library.map(({ id }) => repository.loadRoadmap(id)))
      ).filter((bundle) => bundle !== null);
    }).subscribe({
      next: (roadmaps) => setState({ kind: "ready", roadmaps, repository }),
      error: (error: unknown) =>
        setState({
          kind: error instanceof UpdateRequiredError ? "update" : "unavailable",
        }),
    });
    return () => {
      subscription.unsubscribe();
      database.close();
    };
  }, []);

  if (state.kind !== "ready") return <p role="status">{copy[state.kind]}</p>;
  return (
    <section className="observatory-library" aria-label={copy.label}>
      {state.roadmaps.length > 0 ? (
        <>
          <header>
            <h2>{copy.label}</h2>
            <CreateRoadmap repository={state.repository} />
          </header>
          <ul className="roadmap-cards">
            {state.roadmaps.map((bundle) => (
              <li key={bundle.roadmap.id} className="roadmap-card-item">
                <RoadmapCard bundle={bundle} />
                <RoadmapActions
                  roadmap={bundle.roadmap}
                  repository={state.repository}
                />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="observatory-empty">
          <RoadmapArt clusters={[]} />
          <p role="status">{copy.empty}</p>
          <CreateRoadmap repository={state.repository} />
          <SkyLink className="graph-link" href="/templates">
            {en.navigation.browseTemplates}
          </SkyLink>
        </div>
      )}
    </section>
  );
}

function RoadmapCard({ bundle }: { bundle: RoadmapBundle }) {
  const { roadmap, nodes, progress } = bundle;
  const { clusters } = galaxyLayout(bundle);
  const { level } = roadmapProgress(
    nodes,
    new Map(progress.map((item) => [item.nodeId, item])),
  );
  return (
    <SkyLink
      className="glass-panel roadmap-card"
      dolly
      href={`/r/${roadmap.id}`}
      aria-label={roadmap.title}
      data-theme={roadmap.theme}
    >
      <RoadmapArt clusters={clusters} />
      <div className="roadmap-card-body">
        <h3>{roadmap.title}</h3>
        {roadmap.subtitle && <p>{roadmap.subtitle}</p>}
        <span>{en.navigation.cardMeta(clusters.length, nodes.length)}</span>
        <span className="roadmap-level">{level}%</span>
        <progress aria-label={roadmap.title} value={level} max={100} />
      </div>
    </SkyLink>
  );
}
