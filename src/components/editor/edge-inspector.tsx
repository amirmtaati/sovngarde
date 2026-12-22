"use client";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import { updateConnection } from "@/lib/graph/editor";
import type { Edge, SkillNode } from "@/lib/schema/records";
import type { Edit } from "./use-editor-session";

const copy = en.editor;
export function EdgeInspector({
  edge,
  nodes,
  edit,
  busy,
}: {
  edge: Edge;
  nodes: SkillNode[];
  edit: Edit;
  busy: boolean;
}) {
  const title = (id: string) =>
    nodes.find((node) => node.id === id)?.title ?? id;
  return (
    <>
      <h2>{copy.editConnection}</h2>
      <p>
        {title(edge.from)} → {title(edge.to)}
      </p>
      <form
        className="roadmap-form"
        key={`${edge.id}:${edge.kind}:${edge.minState}`}
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          void edit((draft) =>
            updateConnection(
              draft,
              edge.id,
              fields.get("kind") === "recommends" ? "recommends" : "requires",
              fields.get("state") === "in_progress"
                ? "in_progress"
                : "mastered",
            ),
          );
        }}
      >
        <label>
          {copy.kind}
          <select name="kind" defaultValue={edge.kind}>
            <option value="requires">{copy.requires}</option>
            <option value="recommends">{copy.recommends}</option>
          </select>
        </label>
        <label>
          {copy.minState}
          <select name="state" defaultValue={edge.minState}>
            <option value="mastered">{copy.mastered}</option>
            <option value="in_progress">{copy.inProgress}</option>
          </select>
        </label>
        <GlassButton type="submit" disabled={busy}>
          {copy.save}
        </GlassButton>
        <GlassButton
          variant="quiet"
          disabled={busy}
          onClick={() =>
            void edit((draft) => {
              draft.edges = draft.edges.filter((item) => item.id !== edge.id);
            })
          }
        >
          {copy.remove}
        </GlassButton>
      </form>
    </>
  );
}
