"use client";
import Link from "next/link";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import {
  addConstellation,
  moveConstellation,
  removeConstellation,
} from "@/lib/graph/editor";
import { defaultGalaxyPoint } from "@/lib/graph/galaxy";
import type { StructureBundle } from "@/lib/schema/bundles";
import { ConstellationSettings } from "./constellation-settings";
import { GalaxyEditorMap } from "./galaxy-editor-map";
import { RoadmapSettings } from "./roadmap-settings";
import type { Edit } from "./use-editor-session";

const copy = en.editor;
export function EditorGalaxy({
  structure,
  edit,
  busy,
}: {
  structure: StructureBundle;
  edit: Edit;
  busy: boolean;
}) {
  const { roadmap } = structure;
  const byId = new Map(
    structure.constellations.map((group) => [group.id, group]),
  );
  return (
    <div className="editor-layout">
      <GalaxyEditorMap structure={structure} edit={edit} busy={busy} />
      <section className="glass-panel editor-inspector">
        <h2>{en.graph.constellations}</h2>
        <RoadmapSettings roadmap={roadmap} edit={edit} busy={busy} />
        <form
          className="roadmap-form"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget,
              title = String(new FormData(form).get("title"));
            void edit((draft) => {
              addConstellation(draft, title);
            }).then((ok) => {
              if (ok) form.reset();
            });
          }}
        >
          <label>
            {copy.constellationName}
            <input name="title" required maxLength={80} />
          </label>
          <GlassButton type="submit" disabled={busy}>
            {copy.newConstellation}
          </GlassButton>
        </form>
        {!structure.constellations.length && <p>{copy.empty}</p>}
        {roadmap.constellationOrder.map((id, index) => {
          const group = byId.get(id);
          if (!group) return null;
          const p = roadmap.galaxyLayout[id] ?? defaultGalaxyPoint(index);
          return (
            <section className="editor-subsection" key={id}>
              <Link
                className="editor-group-link"
                aria-disabled={busy}
                onClick={(event) => {
                  if (busy) event.preventDefault();
                }}
                href={`/r/${roadmap.id}/${id}?mode=edit`}
              >
                {group.title} ·{" "}
                {
                  structure.nodes.filter((node) => node.constellationId === id)
                    .length
                }{" "}
                {copy.skills.toLowerCase()}
              </Link>
              <div className="editor-actions">
                <ConstellationSettings group={group} edit={edit} busy={busy} />
                {([-1, 1] as const).map((delta) => (
                  <GlassButton
                    key={delta}
                    variant="quiet"
                    disabled={
                      busy ||
                      index + delta < 0 ||
                      index + delta >= roadmap.constellationOrder.length
                    }
                    onClick={() =>
                      void edit((draft) => {
                        const list = draft.roadmap.constellationOrder;
                        list.splice(index, 1);
                        list.splice(index + delta, 0, id);
                      })
                    }
                  >
                    {delta < 0 ? copy.moveUp : copy.moveDown}
                  </GlassButton>
                ))}
                <GlassButton
                  variant="quiet"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(copy.confirmDelete(group.title)))
                      void edit((draft) => removeConstellation(draft, id));
                  }}
                >
                  {copy.delete}
                </GlassButton>
              </div>
              <form
                className="roadmap-form"
                key={`${p.x},${p.y}`}
                onSubmit={(event) => {
                  event.preventDefault();
                  const fields = new FormData(event.currentTarget);
                  void edit((draft) =>
                    moveConstellation(draft, id, {
                      x: Number(fields.get("x")),
                      y: Number(fields.get("y")),
                    }),
                  );
                }}
              >
                <div className="editor-fields">
                  <label>
                    {copy.x}
                    <input
                      type="number"
                      step="any"
                      name="x"
                      defaultValue={p.x}
                      required
                    />
                  </label>
                  <label>
                    {copy.y}
                    <input
                      type="number"
                      step="any"
                      name="y"
                      defaultValue={p.y}
                      required
                    />
                  </label>
                </div>
                <GlassButton variant="quiet" type="submit" disabled={busy}>
                  {copy.layoutPosition}
                </GlassButton>
              </form>
            </section>
          );
        })}
      </section>
    </div>
  );
}
