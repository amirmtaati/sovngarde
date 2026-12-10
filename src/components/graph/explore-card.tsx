import { en } from "@/copy/en";
import type { SceneNode } from "@/lib/graph/scene";
import type { SkillNode } from "@/lib/schema/records";
import type { useHold } from "./use-hold";

export function ExploreCard({
  node,
  skill,
  selected,
  blocked,
  hold,
  advance,
  close,
  prerequisites,
  select,
}: {
  node: SceneNode;
  skill: SkillNode;
  selected: boolean;
  blocked: boolean;
  hold: ReturnType<typeof useHold>;
  advance: (id: string) => void;
  close: () => void;
  prerequisites: SkillNode[];
  select: (skill: SkillNode) => void;
}) {
  return (
    <aside
      className="glass-panel explore-card"
      role={selected ? "region" : "tooltip"}
      aria-label={node.title}
    >
      <strong>{node.title}</strong>
      {skill.summary && <p>{skill.summary}</p>}
      <p>
        {en.graph.states[node.state]} · {node.rank}/{node.maxRank} ·{" "}
        {en.explore.resources(
          skill.resources.length +
            skill.parts.reduce((sum, p) => sum + p.resources.length, 0),
        )}
        {skill.estimateHours && <> · {en.explore.hours(skill.estimateHours)}</>}
      </p>
      {selected && (
        <>
          {node.state === "locked" && (
            <div>
              {en.explore.locked}{" "}
              {prerequisites.map((p) => (
                <button type="button" key={p.id} onClick={() => select(p)}>
                  {p.title}
                </button>
              ))}
            </div>
          )}
          {node.state !== "mastered" && (
            <button
              type="button"
              disabled={blocked}
              data-charging={hold.charging === node.id}
              onPointerDown={(e) => {
                if (e.button === 0 && e.isPrimary)
                  hold.start(node.id, { x: e.clientX, y: e.clientY });
              }}
              onPointerMove={(e) => hold.move(e.clientX, e.clientY)}
              onPointerLeave={hold.cancel}
              onKeyDown={(e) => {
                if (e.key === " ") {
                  e.preventDefault();
                  if (!e.repeat) hold.start(node.id);
                }
              }}
              onKeyUp={(e) => {
                if (e.key === " ") {
                  e.preventDefault();
                  hold.cancel();
                }
              }}
              onBlur={hold.cancel}
              onClick={(e) => {
                if (e.detail === 0) advance(node.id);
              }}
            >
              {node.state === "locked" && !blocked
                ? en.explore.anyway
                : en.explore.hold}
            </button>
          )}
          <button type="button" onClick={close}>
            {en.explore.close}
          </button>
        </>
      )}
    </aside>
  );
}
