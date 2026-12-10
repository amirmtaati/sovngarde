import { SavedRoadmap } from "@/components/graph/saved-roadmap";

export default async function RoadmapPage({
  params,
}: {
  params: Promise<{ roadmapId: string }>;
}) {
  const { roadmapId } = await params;
  return <SavedRoadmap key={roadmapId} roadmapId={roadmapId} />;
}
