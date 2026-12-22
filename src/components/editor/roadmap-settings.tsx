"use client";
import { useState } from "react";
import { GlassButton } from "@/components/ui/glass-button";
import { GlassDialog, GlassDialogClose } from "@/components/ui/glass-dialog";
import { en } from "@/copy/en";
import {
  lockModeSchema,
  type Roadmap,
  themeSchema,
} from "@/lib/schema/records";
import type { Edit } from "./use-editor-session";

const copy = en.editor;
export function RoadmapSettings({
  roadmap,
  edit,
  busy,
}: {
  roadmap: Roadmap;
  edit: Edit;
  busy: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <GlassDialog
      portal
      title={copy.settings}
      description={roadmap.title}
      trigger={
        <GlassButton variant="quiet" disabled={busy}>
          {copy.settings}
        </GlassButton>
      }
    >
      <form
        className="roadmap-form"
        key={JSON.stringify(roadmap)}
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          setFailed(false);
          void edit((draft) => {
            draft.roadmap.title = String(fields.get("title"));
            draft.roadmap.subtitle =
              String(fields.get("subtitle")) || undefined;
            draft.roadmap.description =
              String(fields.get("description")) || undefined;
            draft.roadmap.theme = themeSchema.parse(fields.get("theme"));
            draft.roadmap.settings.lockMode = lockModeSchema.parse(
              fields.get("mode"),
            );
            const labels = fields.get("labels");
            if (labels === "auto" || labels === "always" || labels === "hover")
              draft.roadmap.settings.showLabels = labels;
          }).then((ok) => setFailed(!ok));
        }}
      >
        <label>
          {copy.title}
          <input
            name="title"
            defaultValue={roadmap.title}
            required
            maxLength={80}
          />
        </label>
        <label>
          {copy.subtitle}
          <input
            name="subtitle"
            defaultValue={roadmap.subtitle}
            maxLength={120}
          />
        </label>
        <label>
          {copy.description}
          <textarea
            name="description"
            defaultValue={roadmap.description}
            maxLength={4000}
          />
        </label>
        <label>
          {en.navigation.switchTheme}
          <select name="theme" defaultValue={roadmap.theme}>
            {themeSchema.options.map((theme) => (
              <option key={theme} value={theme}>
                {en.themes[theme]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {copy.mode}
          <select name="mode" defaultValue={roadmap.settings.lockMode}>
            {lockModeSchema.options.map((mode) => (
              <option key={mode} value={mode}>
                {copy.lockModes[mode]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {copy.labels}
          <select name="labels" defaultValue={roadmap.settings.showLabels}>
            {Object.entries(copy.labelModes).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <GlassButton type="submit" disabled={busy}>
          {copy.save}
        </GlassButton>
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
