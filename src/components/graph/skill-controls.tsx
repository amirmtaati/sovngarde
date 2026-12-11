import { motion } from "motion/react";
import { en } from "@/copy/en";
import { spring } from "@/lib/motion/tokens";
import type { SkillPanelProps as Props } from "./explore-card";

const copy = en.panel;
export function SkillTip({ node, skill }: Pick<Props, "node" | "skill">) {
  return (
    <aside
      className="glass-panel explore-card"
      role="tooltip"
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
    </aside>
  );
}
export function SkillControls({ node, blocked, hold, advance }: Props) {
  const locked = blocked && node.state === "locked";
  return (
    <>
      <div
        className="skill-status"
        title={locked ? en.explore.locked : undefined}
      >
        {(["not_started", "in_progress", "mastered"] as const).map((status) => {
          const current =
            node.state === status ||
            (status === "not_started" &&
              ["locked", "available"].includes(node.state));
          return (
            <button
              key={status}
              type="button"
              aria-pressed={current}
              disabled={locked}
              onClick={() => advance(node.id, { type: "status", status })}
            >
              {current && (
                <motion.span layoutId="current-status" transition={spring.ui} />
              )}
              {copy.status[status]}
            </button>
          );
        })}
      </div>
      {node.maxRank > 1 && (
        <div className="skill-row">
          <span>
            {copy.rank} {"●".repeat(node.rank)}
            {"○".repeat(node.maxRank - node.rank)} {node.rank}/{node.maxRank}
          </span>
          <div>
            {([-1, 1] as const).map((delta) => (
              <button
                type="button"
                key={delta}
                aria-label={delta === 1 ? copy.more : copy.less}
                disabled={
                  locked ||
                  (delta === 1 ? node.rank === node.maxRank : node.rank === 0)
                }
                onClick={() => advance(node.id, { type: "rank", delta })}
              >
                {delta === 1 ? "+" : "−"}
              </button>
            ))}
          </div>
        </div>
      )}
      {node.state !== "mastered" && (
        <button
          type="button"
          className="skill-hold"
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
    </>
  );
}
