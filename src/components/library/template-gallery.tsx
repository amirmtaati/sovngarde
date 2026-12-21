import Link from "next/link";
import { RoadmapArt } from "@/components/navigation/sky-map";
import { en } from "@/copy/en";
import { galaxyLayout } from "@/lib/graph/galaxy";
import { listTemplateIds, loadTemplate } from "@/lib/templates/templates";

export function TemplateGallery({ compact = false }: { compact?: boolean }) {
  const copy = en.navigation;
  return (
    <section className="observatory-library" aria-label={copy.templates}>
      {compact && (
        <header>
          <h2>{copy.startTemplate}</h2>
          <Link className="graph-link" href="/templates">
            {copy.allTemplates}
          </Link>
        </header>
      )}
      <ul className="roadmap-cards">
        {listTemplateIds().map((id) => {
          const template = loadTemplate(id);
          if (!template) return null;
          const { roadmap, nodes } = template.structure;
          const { clusters } = galaxyLayout({
            ...template.structure,
            progress: [],
          });
          return (
            <li key={id}>
              <Link
                className="glass-panel roadmap-card"
                href={`/templates/${id}`}
                data-theme={roadmap.theme}
              >
                <RoadmapArt clusters={clusters} />
                <div className="roadmap-card-body">
                  <h3>{roadmap.title}</h3>
                  <span>{copy.cardMeta(clusters.length, nodes.length)}</span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
