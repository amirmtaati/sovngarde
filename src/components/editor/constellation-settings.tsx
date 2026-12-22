"use client";
import { useState } from "react";
import { GlassButton } from "@/components/ui/glass-button";
import { GlassDialog, GlassDialogClose } from "@/components/ui/glass-dialog";
import { en } from "@/copy/en";
import { constrainPoint } from "@/lib/graph/editor";
import type { Constellation } from "@/lib/schema/records";
import type { Edit } from "./use-editor-session";

const copy = en.editor;
export function ConstellationSettings({
  group,
  edit,
  busy,
  onDraw,
}: {
  group: Constellation;
  edit: Edit;
  busy: boolean;
  onDraw?: () => void;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <GlassDialog
      portal
      title={copy.constellationSettings}
      description={group.title}
      trigger={
        <GlassButton variant="quiet" disabled={busy}>
          {copy.constellationSettings}
        </GlassButton>
      }
    >
      <form
        className="roadmap-form"
        key={JSON.stringify(group)}
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          setFailed(false);
          void edit((draft) => {
            const target = draft.constellations.find(
              (item) => item.id === group.id,
            );
            if (!target) return;
            target.title = String(fields.get("title"));
            target.blurb = String(fields.get("blurb"));
            target.glyph = String(fields.get("glyph")) || undefined;
            target.accent = String(fields.get("accent")) || undefined;
            target.bounds = {
              w: Number(fields.get("width")),
              h: Number(fields.get("height")),
            };
            // Preserve valid positions when shrinking the editable world.
            for (const node of draft.nodes)
              if (node.constellationId === group.id)
                Object.assign(node, constrainPoint(node, target.bounds));
            target.outline = target.outline.map(([x, y]) => {
              const p = constrainPoint({ x, y }, target.bounds);
              return [p.x, p.y];
            });
          }).then((ok) => setFailed(!ok));
        }}
      >
        <label>
          {copy.constellationName}
          <input
            name="title"
            defaultValue={group.title}
            required
            maxLength={80}
          />
        </label>
        <label>
          {copy.constellationBlurb}
          <textarea name="blurb" defaultValue={group.blurb} maxLength={200} />
        </label>
        <label>
          {copy.glyph}
          <input name="glyph" defaultValue={group.glyph} maxLength={40} />
        </label>
        <label>
          {copy.accent}
          <select name="accent" defaultValue={group.accent ?? ""}>
            <option value="">{copy.inheritTheme}</option>
            {Object.entries(en.themes).map(([id, title]) => (
              <option value={id} key={id}>
                {title}
              </option>
            ))}
            {group.accent && !Object.hasOwn(en.themes, group.accent) && (
              <option value={group.accent}>{group.accent}</option>
            )}
          </select>
        </label>
        <label>
          {copy.width}
          <input
            name="width"
            defaultValue={group.bounds.w}
            type="number"
            step="any"
            min={100}
            max={100000}
            required
          />
        </label>
        <label>
          {copy.height}
          <input
            name="height"
            defaultValue={group.bounds.h}
            type="number"
            step="any"
            min={100}
            max={100000}
            required
          />
        </label>
        <GlassButton type="submit" disabled={busy}>
          {copy.save}
        </GlassButton>
        <GlassButton
          variant="quiet"
          disabled={busy || !group.outline.length}
          onClick={() =>
            void edit((draft) => {
              const target = draft.constellations.find(
                (item) => item.id === group.id,
              );
              if (target) target.outline = [];
            })
          }
        >
          {copy.clearOutline}
        </GlassButton>
        {onDraw && (
          <GlassDialogClose asChild>
            <GlassButton variant="quiet" disabled={busy} onClick={onDraw}>
              {copy.drawOutline}
            </GlassButton>
          </GlassDialogClose>
        )}
        {failed && <p role="alert">{copy.saveError}</p>}
        <GlassDialogClose asChild>
          <GlassButton variant="quiet" disabled={busy}>
            {copy.closeSettings}
          </GlassButton>
        </GlassDialogClose>
      </form>
    </GlassDialog>
  );
}
