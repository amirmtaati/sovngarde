import { en } from "@/copy/en";
import { tierIndex } from "@/lib/graph/explore";
import type { buildScene } from "@/lib/graph/scene";
export function ExplorePlaque({
  title,
  scene,
  banner,
  message,
  canUndo,
  undo,
  select,
}: {
  title: string;
  scene: ReturnType<typeof buildScene>;
  banner: string;
  message: string;
  canUndo: boolean;
  undo: () => void;
  select: (id: string | null) => void;
}) {
  const tier = en.explore.tiers[tierIndex(scene.level)];
  return (
    <>
      {" "}
      {scene.nodes.length > 0 && (
        <div className="glass-panel explore-plaque">
          <strong>{title}</strong>
          <span>{en.explore.level(scene.level, tier)}</span>
          <progress aria-label={title} value={scene.level} max={100} />
          <small>
            {en.explore.count(
              scene.nodes.filter((n) => n.state === "mastered").length,
              scene.nodes.length,
            )}
          </small>
          {scene.recommended && (
            <button
              type="button"
              onClick={() => select(scene.recommended?.id ?? null)}
            >
              {en.explore.next} · {scene.recommended.title}
            </button>
          )}
        </div>
      )}
      {banner && (
        <div className="glass-panel explore-banner" role="status">
          {banner}
        </div>
      )}
      <div role="status" className="explore-toast">
        {message && (
          <div className="glass-panel">
            {message}{" "}
            {canUndo && (
              <button type="button" onClick={undo}>
                {en.explore.undo}
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
