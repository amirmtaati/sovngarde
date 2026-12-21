import Link from "next/link";
import { TemplateGallery } from "@/components/library/template-gallery";
import { en } from "@/copy/en";

export default function TemplatesPage() {
  return (
    <main className="sky-intro observatory">
      <Link className="graph-link" href="/">
        {en.graph.back}
      </Link>
      <h1>{en.navigation.templates}</h1>
      <TemplateGallery />
    </main>
  );
}
