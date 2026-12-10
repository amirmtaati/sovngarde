import { ConstellationScreen } from "@/components/graph/constellation-screen";
import { previewBundle } from "./preview-data";

export default function GraphPreviewPage() {
  const [constellation] = previewBundle.constellations;
  if (!constellation) throw new Error("Missing sample constellation.");
  return (
    <ConstellationScreen
      bundle={previewBundle}
      constellation={constellation}
      backHref="/"
    />
  );
}
