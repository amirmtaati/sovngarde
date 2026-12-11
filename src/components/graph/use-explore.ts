import { useEffect, useRef, useState } from "react";
import { en } from "@/copy/en";
import {
  advanceSkill,
  type ProgressEdit,
  type SkillAction,
  tierIndex,
} from "@/lib/graph/explore";
import { constellationProgress } from "@/lib/graph/progress";
import type { RoadmapBundle } from "@/lib/schema/bundles";
import type { DexieRepository } from "@/lib/storage/dexie-repository";

export function useExplore(
  source: RoadmapBundle,
  repository?: DexieRepository,
) {
  const [preview, setPreview] = useState(source);
  const bundle = repository ? source : preview;
  const [edit, setEdit] = useState<ProgressEdit>();
  const [message, setMessage] = useState("");
  const [banner, setBanner] = useState("");
  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => setBanner(""), 1800);
    return () => clearTimeout(timer);
  }, [banner]);
  const pendingWrites = useRef(0);
  useEffect(() => {
    if (!edit) return;
    const timer = setTimeout(() => {
      setEdit(undefined);
      setMessage("");
    }, 6000);
    return () => clearTimeout(timer);
  }, [edit]);
  async function advance(
    id: string,
    action: SkillAction = { type: "advance" },
  ) {
    if (action.type === "note") {
      if (repository)
        await repository.advanceSkill(source.roadmap.id, id, action);
      else
        setPreview((current) => {
          const edit = advanceSkill(current, id, action);
          return edit
            ? {
                ...current,
                progress: [
                  ...current.progress.filter((p) => p.nodeId !== id),
                  edit.after,
                ],
              }
            : current;
        });
      if (edit?.nodeId === id) {
        setEdit(undefined);
        setMessage("");
      }
      return;
    }
    pendingWrites.current++;
    try {
      const change = repository
        ? await repository.advanceSkill(source.roadmap.id, id, action)
        : advanceSkill(bundle, id, action);
      if (!change) return;
      if (!repository)
        setPreview({
          ...bundle,
          progress: [
            ...bundle.progress.filter((p) => p.nodeId !== id),
            change.after,
          ],
        });
      setEdit(change);
      const title = bundle.nodes.find((n) => n.id === id);
      if (title) {
        const local = bundle.nodes.filter(
          (n) => n.constellationId === title.constellationId,
        );
        const progress = new Map(bundle.progress.map((p) => [p.nodeId, p]));
        const previous = constellationProgress(local, progress).level;
        const level = constellationProgress(
          local,
          progress.set(id, change.after),
        ).level;
        if (tierIndex(level) > tierIndex(previous))
          setBanner(
            level === 100
              ? en.explore.done
              : en.explore.reached(en.explore.tiers[tierIndex(level)]),
          );
      }
      if (title)
        setMessage(
          [
            change.override ? en.explore.override : "",
            en.explore.message(
              title.title,
              en.panel.status[change.after.status],
              change.after.rank,
              title.maxRank,
              change.unlocked.length,
            ),
          ]
            .filter(Boolean)
            .join(" "),
        );
    } catch {
      setMessage(en.explore.failed);
    } finally {
      pendingWrites.current--;
    }
  }
  async function undo() {
    if (!edit || pendingWrites.current) return;
    pendingWrites.current++;
    try {
      const ok = repository ? await repository.undoAdvance(edit) : true;
      if (!repository)
        setPreview({
          ...bundle,
          progress: [
            ...bundle.progress.filter((p) => p.nodeId !== edit.nodeId),
            ...(edit.before ? [edit.before] : []),
          ],
        });
      setBanner("");
      setEdit(undefined);
      setMessage(ok ? en.explore.restored : en.explore.changed);
    } catch {
      setMessage(en.explore.failed);
    } finally {
      pendingWrites.current--;
    }
  }
  return { bundle, edit, banner, message, advance, undo };
}
