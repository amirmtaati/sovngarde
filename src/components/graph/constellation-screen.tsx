import Link from "next/link";
import { Breadcrumbs } from "@/components/navigation/breadcrumbs";
import { ConstellationRail } from "@/components/navigation/constellation-rail";
import { en } from "@/copy/en";
import { galaxyLayout } from "@/lib/graph/galaxy";
import type { RoadmapBundle } from "@/lib/schema/bundles";
import type { Constellation } from "@/lib/schema/records";
import { GraphCanvas } from "./graph-canvas";

export function ConstellationScreen({
  bundle,
  constellation,
  backHref,
  repository,
  editAction,
}: {
  bundle: RoadmapBundle;
  editAction?: React.ReactNode;
  constellation: Constellation;
  backHref: string;
  repository?: import("@/lib/storage/dexie-repository").DexieRepository;
}) {
  return (
    <main className="graph-page">
      <header className="graph-page-header">
        <div>
          {repository ? (
            <Breadcrumbs
              roadmap={bundle.roadmap}
              constellation={constellation}
            />
          ) : (
            <p>{bundle.roadmap.title}</p>
          )}
          <h1>{constellation.title}</h1>
        </div>
        {editAction}
        {!repository && (
          <Link className="graph-link" href={backHref}>
            {en.graph.back}
          </Link>
        )}
      </header>
      <div className="galaxy-layout">
        {repository && (
          <ConstellationRail
            base={backHref}
            current={constellation.id}
            clusters={galaxyLayout(bundle).clusters}
          />
        )}
        <GraphCanvas
          key={constellation.id}
          repository={repository}
          bundle={bundle}
          constellation={constellation}
        />
      </div>
    </main>
  );
}
