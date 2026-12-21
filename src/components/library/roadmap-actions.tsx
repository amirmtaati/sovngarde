"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { GlassButton } from "@/components/ui/glass-button";
import { GlassDialog } from "@/components/ui/glass-dialog";
import { en } from "@/copy/en";
import type { Roadmap } from "@/lib/schema/records";
import type { DexieRepository } from "@/lib/storage/dexie-repository";

const copy = en.navigation;
type Action = "rename" | "duplicate" | "delete";

export function RoadmapActions({
  roadmap,
  repository,
}: {
  roadmap: Roadmap;
  repository: DexieRepository;
}) {
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState<Action>();
  const [revision, setRevision] = useState(roadmap.updatedAt);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const titleInput = useRef<HTMLInputElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const firstAction = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    if (action === "delete") cancelButton.current?.focus();
    else if (action) titleInput.current?.focus();
    else firstAction.current?.focus();
  }, [open, action]);

  function changeOpen(next: boolean) {
    if (saving) return;
    setOpen(next);
    setAction(undefined);
    setFailed(false);
    setRevision(roadmap.updatedAt);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || saving) return;
    const title = String(new FormData(event.currentTarget).get("title") ?? "");
    setSaving(true);
    setFailed(false);
    try {
      if (action === "rename")
        await repository.renameRoadmap(roadmap.id, title, revision);
      else if (action === "duplicate")
        await repository.duplicateRoadmap(roadmap.id, title);
      else await repository.deleteRoadmap(roadmap.id, revision);
      setOpen(false);
      setAction(undefined);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <GlassDialog
      open={open}
      onOpenChange={changeOpen}
      trigger={
        <GlassButton
          className="roadmap-card-actions"
          variant="quiet"
          aria-label={copy.roadmapActions(roadmap.title)}
        >
          ⋯
        </GlassButton>
      }
      title={copy.roadmapActions(roadmap.title)}
      description={
        action === "delete"
          ? copy.deleteHint(roadmap.title)
          : action === "duplicate"
            ? copy.duplicateHint
            : copy.manageHint
      }
    >
      {action ? (
        <form className="roadmap-form" onSubmit={submit}>
          {action !== "delete" && (
            <label>
              {copy.newTitle}
              <input
                ref={titleInput}
                name="title"
                required
                maxLength={80}
                defaultValue={
                  action === "rename"
                    ? roadmap.title
                    : copy.copyTitle(roadmap.title)
                }
              />
            </label>
          )}
          {failed && <p role="alert">{copy.manageError}</p>}
          <div>
            <GlassButton
              ref={cancelButton}
              variant="quiet"
              disabled={saving}
              onClick={() => setAction(undefined)}
            >
              {copy.closeCreate}
            </GlassButton>
            <GlassButton type="submit" disabled={saving}>
              {action === "rename" ? copy.save : copy[action]}
            </GlassButton>
          </div>
        </form>
      ) : (
        <div className="roadmap-action-list">
          {(["rename", "duplicate", "delete"] as const).map((item) => (
            <GlassButton
              key={item}
              ref={item === "rename" ? firstAction : undefined}
              variant="quiet"
              onClick={() => {
                setFailed(false);
                setAction(item);
              }}
            >
              {copy[item]}
            </GlassButton>
          ))}
          <GlassButton variant="quiet" onClick={() => changeOpen(false)}>
            {copy.closeCreate}
          </GlassButton>
        </div>
      )}
    </GlassDialog>
  );
}
