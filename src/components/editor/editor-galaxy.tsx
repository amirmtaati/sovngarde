"use client";
import Link from "next/link";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import { addConstellation, removeConstellation } from "@/lib/graph/editor";
import type { StructureBundle } from "@/lib/schema/bundles";
import { lockModeSchema, themeSchema } from "@/lib/schema/records";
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
      <section className="glass-panel editor-inspector">
        <h2>{en.graph.constellations}</h2>
        <form
          className="roadmap-form"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const title = String(new FormData(form).get("title"));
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
              <form
                key={JSON.stringify(group)}
                className="roadmap-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  void edit((draft) => {
                    const target = draft.constellations.find(
                      (item) => item.id === id,
                    );
                    if (target) {
                      target.title = String(data.get("title"));
                      target.blurb = String(data.get("blurb"));
                    }
                  });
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
                  <textarea
                    name="blurb"
                    defaultValue={group.blurb}
                    maxLength={200}
                  />
                </label>
                <div className="editor-actions">
                  <GlassButton type="submit" disabled={busy}>
                    {copy.save}
                  </GlassButton>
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
              </form>
            </section>
          );
        })}
      </section>
      <section className="glass-panel editor-inspector">
        <h2>{copy.settings}</h2>
        <form
          key={JSON.stringify(roadmap)}
          className="roadmap-form"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void edit((draft) => {
              draft.roadmap.title = String(data.get("title"));
              draft.roadmap.theme = themeSchema.parse(data.get("theme"));
              draft.roadmap.settings.lockMode = lockModeSchema.parse(
                data.get("mode"),
              );
              const labels = data.get("labels");
              if (
                labels === "auto" ||
                labels === "always" ||
                labels === "hover"
              )
                draft.roadmap.settings.showLabels = labels;
            });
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
        </form>
      </section>
    </div>
  );
}
