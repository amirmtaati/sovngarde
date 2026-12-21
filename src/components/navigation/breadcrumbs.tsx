import { SkyLink } from "@/components/navigation/sky-navigation";
import { en } from "@/copy/en";
import type { Constellation, Roadmap } from "@/lib/schema/records";

export function Breadcrumbs({
  roadmap,
  constellation,
}: {
  roadmap: Roadmap;
  constellation?: Constellation;
}) {
  return (
    <nav className="sky-crumbs" aria-label={en.navigation.breadcrumb}>
      <SkyLink href="/">{en.graph.back}</SkyLink>
      <span aria-hidden="true">›</span>
      {constellation ? (
        <>
          <SkyLink
            href={`/r/${roadmap.id}`}
            aria-label={en.graph.constellations}
          >
            {roadmap.title}
          </SkyLink>
          <span aria-hidden="true">›</span>
          <span aria-current="page">{constellation.title}</span>
        </>
      ) : (
        <span aria-current="page">{roadmap.title}</span>
      )}
    </nav>
  );
}
