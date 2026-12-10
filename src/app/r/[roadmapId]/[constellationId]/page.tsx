import { SavedRoadmap } from "@/components/graph/saved-roadmap";

export default async function SavedConstellationPage({
  params,
}: {
  params: Promise<{ roadmapId: string; constellationId: string }>;
}) {
  const { roadmapId, constellationId } = await params;
  return (
    <SavedRoadmap
      key={`${roadmapId}/${constellationId}`}
      roadmapId={roadmapId}
      constellationId={constellationId}
    />
  );
}
