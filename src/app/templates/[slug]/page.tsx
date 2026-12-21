import Link from "next/link";
import { notFound } from "next/navigation";
import { AddTemplate } from "@/components/library/add-template";
import { RoadmapArt } from "@/components/navigation/sky-map";
import { en } from "@/copy/en";
import { galaxyLayout } from "@/lib/graph/galaxy";
import { listTemplateIds, loadTemplate } from "@/lib/templates/templates";

export function generateStaticParams() {
  return listTemplateIds().map((slug) => ({ slug }));
}

export default async function TemplatePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const template = loadTemplate(slug);
  if (!template) notFound();
  const { roadmap, nodes } = template.structure;
  const { clusters } = galaxyLayout({ ...template.structure, progress: [] });
  return (
    <main className="sky-intro observatory">
      <Link className="graph-link" href="/templates">
        {en.navigation.templates}
      </Link>
      <h1>{roadmap.title}</h1>
      <p>
        {roadmap.subtitle ??
          en.navigation.cardMeta(clusters.length, nodes.length)}
      </p>
      <section
        className="glass-panel template-preview"
        aria-label={en.navigation.templatePreview}
        data-theme={roadmap.theme}
      >
        <RoadmapArt clusters={clusters} />
        {clusters.length ? (
          <ul>
            {clusters.map(({ group }) => (
              <li key={group.id}>{group.title}</li>
            ))}
          </ul>
        ) : (
          <p>{en.navigation.templateEmpty}</p>
        )}
      </section>
      <AddTemplate templateId={slug} />
    </main>
  );
}
