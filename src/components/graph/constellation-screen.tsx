import Link from "next/link";
import { en } from "@/copy/en";
import type { RoadmapBundle } from "@/lib/schema/bundles";
import type { Constellation } from "@/lib/schema/records";
import { GraphCanvas } from "./graph-canvas";

export function ConstellationScreen({
  bundle,
  constellation,
  backHref,
  repository,
}: {
  bundle: RoadmapBundle;
  constellation: Constellation;
  backHref: string;
  repository?: import("@/lib/storage/dexie-repository").DexieRepository;
}) {
  return (
    <main className="graph-page">
      <header className="graph-page-header">
        <div>
          <p>{bundle.roadmap.title}</p>
          <h1>{constellation.title}</h1>
        </div>
        <Link className="graph-link" href={backHref}>
          {backHref === "/" ? en.graph.back : en.graph.constellations}
        </Link>
      </header>
      <GraphCanvas
        key={constellation.id}
        repository={repository}
        bundle={bundle}
        constellation={constellation}
      />
    </main>
  );
}
