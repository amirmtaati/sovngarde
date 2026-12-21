"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { GlassButton } from "@/components/ui/glass-button";
import { GlassDialog, GlassDialogClose } from "@/components/ui/glass-dialog";
import { en } from "@/copy/en";
import { lockModeSchema, themeSchema } from "@/lib/schema/records";
import type { DexieRepository } from "@/lib/storage/dexie-repository";
import {
  copyTemplate,
  listTemplateIds,
  loadTemplate,
} from "@/lib/templates/templates";

const copy = en.navigation;

export function CreateRoadmap({ repository }: { repository: DexieRepository }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const fields = new FormData(event.currentTarget);
    setFailed(false);
    setSaving(true);
    try {
      const template = loadTemplate(String(fields.get("template") ?? "blank"));
      if (!template) throw new Error("Missing template");
      const bundle = copyTemplate(template);
      bundle.roadmap.title = String(fields.get("title") ?? "").trim();
      bundle.roadmap.subtitle =
        String(fields.get("subtitle") ?? "").trim() || undefined;
      bundle.roadmap.theme = themeSchema.parse(fields.get("theme"));
      bundle.roadmap.settings.lockMode = lockModeSchema.parse(
        fields.get("mode"),
      );
      await repository.saveStructure(bundle);
      router.push(`/r/${bundle.roadmap.id}`);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }
  return (
    <GlassDialog
      title={copy.newRoadmap}
      description={copy.startTemplate}
      trigger={<GlassButton>{copy.newRoadmap}</GlassButton>}
    >
      <form className="roadmap-form" onSubmit={create}>
        <label>
          {copy.templates}
          <select name="template" defaultValue="blank">
            {listTemplateIds().map((id) => (
              <option key={id} value={id}>
                {loadTemplate(id)?.structure.roadmap.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          {copy.newTitle}
          <input name="title" required maxLength={80} />
        </label>
        <label>
          {copy.newSubtitle}
          <input name="subtitle" maxLength={120} />
        </label>
        <label>
          {en.themeLabel}
          <select name="theme" defaultValue="frost">
            {Object.entries(en.themes).map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <label>
          {copy.lockMode}
          <select name="mode" defaultValue="strict">
            {Object.entries(copy.modes).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {failed && <p role="alert">{copy.createError}</p>}
        <div>
          <GlassDialogClose asChild>
            <GlassButton variant="quiet">{copy.closeCreate}</GlassButton>
          </GlassDialogClose>
          <GlassButton type="submit" disabled={saving}>
            {copy.create}
          </GlassButton>
        </div>
      </form>
    </GlassDialog>
  );
}
