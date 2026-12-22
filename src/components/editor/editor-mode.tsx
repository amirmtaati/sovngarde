"use client";
import dynamic from "next/dynamic";
import { useContext, useEffect, useState } from "react";
import { SkyTheme } from "@/components/sky/sky-theme";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import type { RoadmapBundle } from "@/lib/schema/bundles";
import { themeSchema } from "@/lib/schema/records";

const EditorWorkspace = dynamic(
  () => import("./editor-workspace").then((module) => module.EditorWorkspace),
  { ssr: false, loading: () => <p role="status">{en.graph.loading}</p> },
);

export function RoadmapMode({
  bundle,
  constellationId,
  children,
}: {
  bundle: RoadmapBundle;
  constellationId?: string;
  children: (editAction: React.ReactNode) => React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const { setTheme } = useContext(SkyTheme);
  const override = themeSchema.safeParse(
    bundle.constellations.find((group) => group.id === constellationId)?.accent,
  );
  const theme = override.success ? override.data : bundle.roadmap.theme;
  useEffect(() => {
    setTheme(theme);
  }, [setTheme, theme]);

  const key = `sovngarde:mode:${bundle.roadmap.id}`;
  function changeMode(value: boolean) {
    setEditing(value);
    const url = new URL(location.href);
    if (value) url.searchParams.set("mode", "edit");
    else url.searchParams.delete("mode");
    history.replaceState(history.state, "", url);
    try {
      localStorage.setItem(key, value ? "edit" : "explore");
    } catch {
      /* Optional preference. */
    }
  }

  useEffect(() => {
    let saved = false;
    try {
      saved = localStorage.getItem(key) === "edit";
    } catch {
      /* Optional preference. */
    }
    setEditing(
      new URLSearchParams(location.search).get("mode") === "edit" || saved,
    );
  }, [key]);

  useEffect(() => {
    if (editing) return;
    function onKey(event: KeyboardEvent) {
      if (
        event.key.toLowerCase() !== "e" ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.repeat ||
        (event.target instanceof HTMLElement &&
          (event.target.matches("input,textarea,select") ||
            event.target.isContentEditable))
      )
        return;
      event.preventDefault();
      changeMode(true);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (editing)
    return (
      <EditorWorkspace
        bundle={bundle}
        constellationId={constellationId}
        onExplore={() => changeMode(false)}
      />
    );
  return children(
    <GlassButton onClick={() => changeMode(true)}>
      {en.editor.edit}
    </GlassButton>,
  );
}
