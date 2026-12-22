"use client";
import { nanoid } from "nanoid";
import { useId } from "react";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import {
  connectSkills,
  moveOrderedItem,
  moveSkill,
  removeSkills,
} from "@/lib/graph/editor";
import type { StructureBundle } from "@/lib/schema/bundles";
import { type SkillNode, skillNodeSchema } from "@/lib/schema/records";
import { MarkdownField } from "./markdown-field";
import { ReorderControls } from "./reorder-controls";
import { ResourceEditor } from "./resource-editor";
import type { Edit } from "./use-editor-session";

const copy = en.editor;
type Props = {
  node: SkillNode;
  structure: StructureBundle;
  edit: Edit;
  busy: boolean;
  onSelectEdge?: (id: string) => void;
};
export function SkillInspector({
  node,
  structure,
  edit,
  busy,
  onSelectEdge,
}: Props) {
  const partsScope = useId();
  function update(mutation: (node: SkillNode) => void) {
    return edit((draft) => {
      const current = draft.nodes.find((item) => item.id === node.id);
      if (current) mutation(current);
    });
  }
  return (
    <>
      <h2>{copy.inspector}</h2>
      <form
        className="roadmap-form"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void edit((draft) => {
            const index = draft.nodes.findIndex((item) => item.id === node.id);
            const current = draft.nodes[index];
            if (!current) return;
            draft.nodes[index] = skillNodeSchema.parse({
              ...current,
              title: String(data.get("title")),
              summary: String(data.get("summary")),
              body: String(data.get("body")),
              kind: data.get("kind"),
              tier: Number(data.get("tier")),
              maxRank: Number(data.get("rank")),
              weight: Number(data.get("weight")),
              estimateHours: data.get("hours")
                ? Number(data.get("hours"))
                : undefined,
              tags: String(data.get("tags"))
                .split(",")
                .map((tag) => tag.trim())
                .filter(Boolean),
            });
            moveSkill(
              draft,
              node.id,
              { x: Number(data.get("x")), y: Number(data.get("y")) },
              false,
            );
          });
        }}
      >
        <label>
          {copy.title}
          <input
            name="title"
            defaultValue={node.title}
            required
            maxLength={60}
          />
        </label>
        <label>
          {copy.summary}
          <textarea
            name="summary"
            defaultValue={node.summary}
            maxLength={200}
          />
        </label>
        <MarkdownField initial={node.body} />
        <label>
          {copy.kind}
          <select name="kind" defaultValue={node.kind}>
            {Object.entries(copy.kinds).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="editor-fields">
          <label>
            {copy.tier}
            <input
              name="tier"
              type="number"
              defaultValue={node.tier}
              min={1}
              max={4}
              required
            />
          </label>
          <label>
            {copy.rank}
            <input
              name="rank"
              type="number"
              defaultValue={node.maxRank}
              min={1}
              max={5}
              required
            />
          </label>
        </div>
        <div className="editor-fields">
          <label>
            {copy.weight}
            <input
              name="weight"
              type="number"
              defaultValue={node.weight}
              min={0.01}
              step="any"
              required
            />
          </label>
          <label>
            {copy.hours}
            <input
              name="hours"
              type="number"
              defaultValue={node.estimateHours}
              min={0.01}
              step="any"
            />
          </label>
        </div>
        <label>
          {copy.tags}
          <input name="tags" defaultValue={node.tags.join(", ")} />
        </label>
        <div className="editor-fields" key={`${node.x},${node.y}`}>
          <label>
            {copy.x}
            <input
              name="x"
              type="number"
              step="any"
              defaultValue={node.x}
              required
            />
          </label>
          <label>
            {copy.y}
            <input
              name="y"
              type="number"
              step="any"
              defaultValue={node.y}
              required
            />
          </label>
        </div>
        <GlassButton type="submit" disabled={busy}>
          {copy.save}
        </GlassButton>
      </form>
      <ResourceEditor
        resources={node.resources}
        busy={busy}
        onChange={(mutation) => update((item) => mutation(item.resources))}
      />
      <section className="editor-subsection">
        <h3>{copy.parts}</h3>
        {node.parts.map((part, index) => (
          <section key={part.id} className="editor-part">
            <h4>{part.title}</h4>
            <ReorderControls
              scope={partsScope}
              id={part.id}
              title={part.title}
              index={index}
              length={node.parts.length}
              disabled={busy}
              onMove={(id, to) =>
                void update((item) =>
                  moveOrderedItem(
                    item.parts,
                    id,
                    to - item.parts.findIndex((entry) => entry.id === id),
                  ),
                )
              }
            />
            <form
              className="roadmap-form"
              onSubmit={(event) => {
                event.preventDefault();
                const fields = new FormData(event.currentTarget);
                void update((item) => {
                  const target = item.parts.find(
                    (entry) => entry.id === part.id,
                  );
                  if (target) {
                    target.title = String(fields.get("title"));
                    target.note = String(fields.get("note"));
                  }
                });
              }}
            >
              <label>
                {copy.partTitle}
                <input
                  name="title"
                  defaultValue={part.title}
                  required
                  maxLength={80}
                />
              </label>
              <label>
                {copy.partNote}
                <textarea
                  name="note"
                  defaultValue={part.note}
                  maxLength={2000}
                />
              </label>
              <div className="editor-actions">
                <GlassButton type="submit" disabled={busy}>
                  {copy.save}
                </GlassButton>
                <GlassButton
                  variant="quiet"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(copy.confirmDelete(part.title)))
                      void update((item) => {
                        item.parts = item.parts.filter(
                          (entry) => entry.id !== part.id,
                        );
                      });
                  }}
                >
                  {copy.remove}
                </GlassButton>
              </div>
            </form>
            <ResourceEditor
              resources={part.resources}
              busy={busy}
              onChange={(mutation) =>
                update((item) => {
                  const target = item.parts.find(
                    (entry) => entry.id === part.id,
                  );
                  if (target) mutation(target.resources);
                })
              }
            />
          </section>
        ))}
        <form
          className="roadmap-form"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const title = String(new FormData(form).get("title"));
            void update((item) => {
              item.parts.push({ id: nanoid(12), title, resources: [] });
            }).then((ok) => {
              if (ok) form.reset();
            });
          }}
        >
          <label>
            {copy.partTitle}
            <input name="title" required maxLength={80} />
          </label>
          <GlassButton type="submit" disabled={busy}>
            {copy.addPart}
          </GlassButton>
        </form>
      </section>
      <Connections
        node={node}
        structure={structure}
        edit={edit}
        busy={busy}
        onSelectEdge={onSelectEdge}
      />
      <GlassButton
        variant="quiet"
        disabled={busy}
        onClick={() => {
          if (window.confirm(copy.confirmDelete(node.title)))
            void edit((draft) => removeSkills(draft, [node.id]));
        }}
      >
        {copy.delete}
      </GlassButton>
    </>
  );
}

function Connections({ node, structure, edit, busy, onSelectEdge }: Props) {
  const edges = structure.edges.filter(
    (edge) => edge.from === node.id || edge.to === node.id,
  );
  const title = (id: string) =>
    structure.nodes.find((item) => item.id === id)?.title;
  return (
    <section className="editor-subsection">
      <h3>{copy.connections}</h3>
      {!edges.length && <p>{copy.noConnections}</p>}
      {edges.map((edge) => (
        <div key={edge.id} className="editor-reference">
          <span>
            {title(edge.from)} → {title(edge.to)} · {copy[edge.kind]}
          </span>
          {onSelectEdge && (
            <GlassButton
              variant="quiet"
              disabled={busy}
              onClick={() => onSelectEdge(edge.id)}
            >
              {copy.editConnection}
            </GlassButton>
          )}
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
        </div>
      ))}
      {structure.nodes.length > 1 && (
        <form
          className="roadmap-form"
          onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            const target = String(fields.get("target"));
            const inbound = fields.get("direction") === "in";
            void edit((draft) =>
              connectSkills(
                draft,
                inbound ? target : node.id,
                inbound ? node.id : target,
                fields.get("kind") === "recommends" ? "recommends" : "requires",
                fields.get("state") === "in_progress"
                  ? "in_progress"
                  : "mastered",
              ),
            );
          }}
        >
          <label>
            {copy.connect}
            <select name="target" required>
              {structure.nodes
                .filter((item) => item.id !== node.id)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} ·{" "}
                    {
                      structure.constellations.find(
                        (group) => group.id === item.constellationId,
                      )?.title
                    }
                  </option>
                ))}
            </select>
          </label>
          <select aria-label={copy.connect} name="direction">
            <option value="out">{copy.successor}</option>
            <option value="in">{copy.prerequisite}</option>
          </select>
          <select aria-label={copy.kind} name="kind">
            <option value="requires">{copy.requires}</option>
            <option value="recommends">{copy.recommends}</option>
          </select>
          <select aria-label={copy.minState} name="state">
            <option value="mastered">{copy.mastered}</option>
            <option value="in_progress">{copy.inProgress}</option>
          </select>
          <GlassButton type="submit" disabled={busy}>
            {copy.connect}
          </GlassButton>
        </form>
      )}
    </section>
  );
}
