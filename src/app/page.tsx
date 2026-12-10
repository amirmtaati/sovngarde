import Link from "next/link";
import { RoadmapLibrary } from "@/components/library/roadmap-library";
import { en } from "@/copy/en";

export default function Home() {
  return (
    <main className="sky-intro mx-auto flex w-full max-w-3xl flex-col items-center px-6 text-center">
      <h1>{en.name}</h1>
      <p>{en.tagline}</p>
      <RoadmapLibrary />
      <Link className="graph-link" href="/dev/graph">
        {en.graph.preview}
      </Link>
    </main>
  );
}
