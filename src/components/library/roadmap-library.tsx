"use client";

import { liveQuery } from "dexie";
import Link from "next/link";
import { useEffect, useState } from "react";
import { en } from "@/copy/en";
import { UpdateRequiredError } from "@/lib/schema/migrations";
import type { Roadmap } from "@/lib/schema/records";
import { SovngardeDatabase } from "@/lib/storage/database";
import { DexieRepository } from "@/lib/storage/dexie-repository";

type LibraryState =
  | { kind: "loading" | "unavailable" | "update" }
  | { kind: "ready"; roadmaps: Roadmap[] };

export function RoadmapLibrary() {
  const [state, setState] = useState<LibraryState>({ kind: "loading" });
  const copy = en.library;
  useEffect(() => {
    const database = new SovngardeDatabase();
    const repository = new DexieRepository(database);
    const subscription = liveQuery(() => repository.listRoadmaps()).subscribe({
      next: (roadmaps) => setState({ kind: "ready", roadmaps }),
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
  if (!state.roadmaps.length) return <p role="status">{copy.empty}</p>;
  return (
    <section className="glass-panel library-summary" aria-label={copy.label}>
      <h2>{copy.label}</h2>
      <ul>
        {state.roadmaps.map(({ id, title }) => (
          <li key={id}>
            <Link className="graph-link" href={`/r/${id}`}>
              {title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
