import Link from "next/link";
import { RoadmapLibrary } from "@/components/library/roadmap-library";
import { TemplateGallery } from "@/components/library/template-gallery";
import { en } from "@/copy/en";

export default function Home() {
  return (
    <main className="sky-intro observatory">
      <h1>{en.name}</h1>
      <p>{en.tagline}</p>
      <RoadmapLibrary />
      <TemplateGallery compact />
      <Link className="graph-link" href="/dev/graph">
        {en.graph.preview}
      </Link>
    </main>
  );
}
