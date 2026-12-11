import { motion } from "motion/react";
import { startTransition, useOptimistic, useRef, useState } from "react";
import { en } from "@/copy/en";
import type { SkillAction } from "@/lib/graph/explore";
import type { SceneNode } from "@/lib/graph/scene";
import { topologicalOrder } from "@/lib/graph/topology";
import { duration, spring, stagger } from "@/lib/motion/tokens";
import { useMotionPrefs } from "@/lib/motion/use-motion-prefs";
import type { RoadmapBundle } from "@/lib/schema/bundles";
import type { SkillNode } from "@/lib/schema/records";
import { Notes, Prose, References } from "./skill-content";
import { SkillControls } from "./skill-controls";
import type { useHold } from "./use-hold";

const copy = en.panel;
export type SkillPanelProps = {
  node: SceneNode;
  skill: SkillNode;
  blocked: boolean;
  hold: ReturnType<typeof useHold>;
  advance: (id: string, action?: SkillAction) => Promise<void>;
  close: () => void;
  unmet: string[];
  select: (skill: SkillNode) => void;
  bundle: RoadmapBundle;
};
export function ExploreCard(props: SkillPanelProps) {
  const { node, skill, advance, blocked, close, select, unmet, bundle } = props;
  const { reduced } = useMotionPrefs();
  const [snap, setSnap] = useState(62);
  const origin = useRef(0);
  const dragged = useRef(false);
  const progress = bundle.progress.find((p) => p.nodeId === node.id);
  const [done, toggle] = useOptimistic(
    progress?.partsDone ?? [],
    (
      current: string[],
      change: { nodeId: string; id: string; checked: boolean },
    ) => {
      if (change.nodeId !== node.id) return current;
      const ids = new Set(current);
      if (change.checked) ids.add(change.id);
      else ids.delete(change.id);
      return [...ids];
    },
  );
  const order = topologicalOrder(
    bundle.nodes.filter((n) => n.constellationId === skill.constellationId),
    bundle.edges,
  );
  const index = order.findIndex((n) => n.id === node.id);
  const group = bundle.constellations.find(
    (c) => c.id === skill.constellationId,
  );
  const mobile = window.matchMedia("(max-width:767px)").matches;
  const offscreen = mobile ? { y: "100%" } : { x: "100%" };
  const sections = [
    <SkillControls key="controls" {...props} />,
    (skill.body || skill.summary) && (
      <section key="overview">
        <h3>{copy.overview}</h3>
        <Prose text={skill.body ?? skill.summary ?? ""} />
      </section>
    ),
    ...(["requires", "unlocks"] as const).map((direction) => {
      const incoming = direction === "requires";
      const ids = new Set(
        bundle.edges
          .filter(
            (e) =>
              e.kind === "requires" && (incoming ? e.to : e.from) === node.id,
          )
          .map((e) => (incoming ? e.from : e.to)),
      );
      if (!ids.size) return null;
      return (
        <section key={direction}>
          <h3>{copy[direction]}</h3>
          {incoming && node.state === "locked" && (
            <small>{en.explore.locked}</small>
          )}
          {bundle.nodes
            .filter((n) => ids.has(n.id))
            .map((n) => (
              <button
                className="skill-chip"
                type="button"
                key={n.id}
                onClick={() => select(n)}
              >
                <span aria-hidden="true">
                  {incoming ? (unmet.includes(n.id) ? "◌" : "✓") : "↗"}
                </span>{" "}
                {n.title}
              </button>
            ))}
        </section>
      );
    }),
    skill.parts.length > 0 && (
      <section key="parts">
        <h3>
          {copy.parts} · {done.length}/{skill.parts.length}
        </h3>
        {skill.parts.map((part) => (
          <div key={part.id} className="skill-part">
            <label>
              <input
                type="checkbox"
                checked={done.includes(part.id)}
                disabled={blocked && node.state === "locked"}
                onChange={(e) => {
                  const partChange = { id: part.id, checked: e.target.checked };
                  startTransition(async () => {
                    toggle({ ...partChange, nodeId: node.id });
                    await advance(node.id, { type: "part", ...partChange });
                  });
                }}
              />
              {part.title}
            </label>
            {part.note && <Prose text={part.note} />}
            {part.resources.length > 0 && (
              <details>
                <summary>{en.explore.resources(part.resources.length)}</summary>
                <References items={part.resources} />
              </details>
            )}
          </div>
        ))}
        {done.length === skill.parts.length && node.state !== "mastered" && (
          <div>
            {copy.complete}{" "}
            <button
              type="button"
              disabled={blocked}
              onClick={() =>
                advance(node.id, { type: "status", status: "mastered" })
              }
            >
              {copy.master}
            </button>
          </div>
        )}
      </section>
    ),
    skill.resources.length > 0 && (
      <section key="refs">
        <h3>{copy.references}</h3>
        <References items={skill.resources} />
      </section>
    ),
    <Notes
      key="notes"
      note={progress?.note ?? ""}
      save={(note) => advance(node.id, { type: "note", note })}
    />,
  ].filter(Boolean);
  return (
    <motion.aside
      className="glass-panel skill-panel"
      role="region"
      aria-label={node.title}
      data-snap={snap}
      initial={reduced ? false : offscreen}
      animate={{ x: 0, y: 0 }}
      transition={spring.panel}
      exit={
        reduced
          ? { opacity: 0 }
          : { ...offscreen, transition: { duration: 0.18 } }
      }
    >
      <header>
        <button
          className="skill-grip"
          type="button"
          aria-label={copy.resize}
          onPointerDown={(e) => {
            origin.current = e.clientY;
            dragged.current = false;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerUp={(e) => {
            const distance = origin.current - e.clientY;
            if (Math.abs(distance) > 25) {
              dragged.current = true;
              setSnap(
                Math.max(32, Math.min(92, snap + 30 * Math.sign(distance))),
              );
            }
          }}
          onClick={(e) => {
            if (!dragged.current || !e.detail)
              setSnap(snap === 92 ? 32 : snap + 30);
          }}
        >
          <span />
        </button>
        <div className="skill-row">
          {([-1, 1] as const).map((delta) => {
            const neighbor = order[index + delta];
            return (
              <button
                key={delta}
                type="button"
                aria-label={delta < 0 ? copy.previous : copy.next}
                disabled={!neighbor}
                onClick={() => neighbor && select(neighbor)}
              >
                {delta < 0 ? "‹" : "›"}
              </button>
            );
          })}
          <h2>
            <span data-state={node.state}>
              {en.graph.stateMarks[node.state]}
            </span>{" "}
            {node.title}
          </h2>
          <button type="button" onClick={close} aria-label={en.explore.close}>
            ×
          </button>
        </div>
        <small>
          {group?.title} · {copy.tier(skill.tier)}
          {skill.estimateHours && (
            <> · {en.explore.hours(skill.estimateHours)}</>
          )}
        </small>
      </header>
      <div className="skill-scroll" key={node.id}>
        {sections.map((section, i) => (
          <motion.div
            key={section ? section.key : undefined}
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * stagger.list, duration: duration.fast }}
          >
            {section}
          </motion.div>
        ))}
      </div>
    </motion.aside>
  );
}
