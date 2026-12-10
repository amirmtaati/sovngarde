"use client";

import { liveQuery } from "dexie";
import Link from "next/link";
import { useEffect, useState } from "react";
import { en } from "@/copy/en";
import type { RoadmapBundle } from "@/lib/schema/bundles";
import { UpdateRequiredError } from "@/lib/schema/migrations";
import { idSchema } from "@/lib/schema/records";
import { SovngardeDatabase } from "@/lib/storage/database";
import { DexieRepository } from "@/lib/storage/dexie-repository";
import { ConstellationScreen } from "./constellation-screen";

type Stored =
  | { kind: "loading" | "missing" | "unavailable" | "update" }
  | { kind: "ready"; bundle: RoadmapBundle; repository: DexieRepository };

export function SavedRoadmap({
  roadmapId,
  constellationId,
}: {
  roadmapId: string;
  constellationId?: string;
}) {
  const valid = idSchema.safeParse(roadmapId).success;
  const [state, setState] = useState<Stored>({ kind: "loading" });

  useEffect(() => {
    if (!valid) return;
    const db = new SovngardeDatabase();
    const repository = new DexieRepository(db);
    const subscription = liveQuery(() =>
      repository.loadRoadmap(roadmapId),
    ).subscribe({
      next: (bundle) =>
        setState(
          bundle ? { kind: "ready", bundle, repository } : { kind: "missing" },
        ),
      error: (error: unknown) =>
        setState({
          kind: error instanceof UpdateRequiredError ? "update" : "unavailable",
        }),
    });
    return () => {
      subscription.unsubscribe();
      db.close();
    };
  }, [roadmapId, valid]);

  const backHref = `/r/${roadmapId}`;
  if (!valid || state.kind === "missing")
    return <GraphNotice message={en.graph.missingRoadmap} />;
  if (state.kind === "loading")
    return <GraphNotice message={en.graph.loading} />;
  if (state.kind === "unavailable" || state.kind === "update")
    return <GraphNotice message={en.library[state.kind]} />;
  if (state.kind !== "ready") return null;

  const { bundle } = state;
  const groups = new Map(
    bundle.constellations.map((group) => [group.id, group]),
  );
  if (constellationId !== undefined) {
    const group = groups.get(constellationId);
    return group ? (
      <ConstellationScreen
        repository={state.repository}
        bundle={bundle}
        constellation={group}
        backHref={backHref}
      />
    ) : (
      <GraphNotice
        message={en.graph.missingConstellation}
        backHref={backHref}
      />
    );
  }

  return (
    <main className="glass-panel graph-index">
      <Link href="/" className="graph-link">
        {en.graph.back}
      </Link>
      <h1>{bundle.roadmap.title}</h1>
      {bundle.roadmap.constellationOrder.length > 0 ? (
        <ul aria-label={en.graph.constellations}>
          {bundle.roadmap.constellationOrder.map((id) => (
            <li key={id}>
              <Link href={`${backHref}/${id}`} className="graph-link">
                {groups.get(id)?.title}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p role="status">{en.graph.emptyRoadmap}</p>
      )}
    </main>
  );
}

function GraphNotice({
  message,
  backHref = "/",
}: {
  message: string;
  backHref?: string;
}) {
  return (
    <main className="glass-panel graph-index">
      <p role="status">{message}</p>
      <Link href={backHref} className="graph-link">
        {backHref === "/" ? en.graph.back : en.graph.constellations}
      </Link>
    </main>
  );
}
