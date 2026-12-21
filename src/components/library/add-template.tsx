"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import { SovngardeDatabase } from "@/lib/storage/database";
import { DexieRepository } from "@/lib/storage/dexie-repository";
import { copyTemplate, loadTemplate } from "@/lib/templates/templates";

export function AddTemplate({ templateId }: { templateId: string }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  async function add() {
    if (saving) return;
    setSaving(true);
    setFailed(false);
    const database = new SovngardeDatabase();
    try {
      const template = loadTemplate(templateId);
      if (!template) throw new Error("Missing template");
      const bundle = copyTemplate(template);
      await new DexieRepository(database).saveStructure(bundle);
      router.push(`/r/${bundle.roadmap.id}`);
    } catch {
      setFailed(true);
      setSaving(false);
    } finally {
      database.close();
    }
  }
  return (
    <div>
      <GlassButton onClick={add} disabled={saving}>
        {en.navigation.addTemplate}
      </GlassButton>
      {failed && <p role="alert">{en.navigation.templateError}</p>}
    </div>
  );
}
