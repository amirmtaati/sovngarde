"use client";
import { nanoid } from "nanoid";
import { useId, useState } from "react";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import { moveOrderedItem } from "@/lib/graph/editor";
import { detectResourceType } from "@/lib/graph/resource-type";
import {
  httpUrlSchema,
  type Resource,
  resourceSchema,
  resourceTypeSchema,
} from "@/lib/schema/records";
import { ReorderControls } from "./reorder-controls";

const copy = en.editor;
type Change = (update: (items: Resource[]) => void) => Promise<boolean>;
export function ResourceEditor({
  resources,
  busy,
  onChange,
}: {
  resources: Resource[];
  busy: boolean;
  onChange: Change;
}) {
  const [editing, setEditing] = useState<string>();
  const scope = useId();
  return (
    <section className="editor-subsection">
      <h3>{copy.references}</h3>
      {resources.map((resource, index) => (
        <section key={resource.id} className="editor-reference-row">
          <div className="editor-reference">
            <a
              href={resource.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
            >
              {resource.primary ? "★ " : ""}
              {resource.title}
            </a>
            <span className="editor-reference-type">
              {copy.resourceTypes[resource.type]}
            </span>
          </div>
          <div className="editor-actions">
            <ReorderControls
              scope={scope}
              id={resource.id}
              title={resource.title}
              index={index}
              length={resources.length}
              disabled={busy}
              onMove={(id, to) =>
                void onChange((items) =>
                  moveOrderedItem(
                    items,
                    id,
                    to - items.findIndex((item) => item.id === id),
                  ),
                )
              }
            />
            <GlassButton
              variant="quiet"
              disabled={busy}
              aria-expanded={editing === resource.id}
              onClick={() =>
                setEditing(editing === resource.id ? undefined : resource.id)
              }
            >
              {copy.referenceEdit}
            </GlassButton>
            <GlassButton
              variant="quiet"
              disabled={busy}
              onClick={() =>
                void onChange((items) => {
                  const index = items.findIndex(
                    (item) => item.id === resource.id,
                  );
                  if (index >= 0) items.splice(index, 1);
                })
              }
            >
              {copy.remove}
            </GlassButton>
          </div>
          {editing === resource.id && (
            <ResourceFields
              resource={resource}
              busy={busy}
              onSave={(fields) =>
                onChange((items) => {
                  const index = items.findIndex(
                    (item) => item.id === resource.id,
                  );
                  if (index < 0) return;
                  if (fields.primary)
                    for (const item of items) item.primary = false;
                  items[index] = fields;
                })
              }
              onCancel={() => setEditing(undefined)}
            />
          )}
        </section>
      ))}
      <form
        className="roadmap-form"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget,
            data = new FormData(form);
          void onChange((items) => {
            const url = httpUrlSchema.parse(String(data.get("url")));
            items.push({
              id: nanoid(12),
              title: String(data.get("title")),
              url,
              type: detectResourceType(url),
            });
          }).then((ok) => {
            if (ok) form.reset();
          });
        }}
      >
        <label>
          {copy.referenceTitle}
          <input name="title" required maxLength={120} />
        </label>
        <label>
          {copy.referenceUrl}
          <input name="url" type="url" required placeholder="https://" />
        </label>
        <GlassButton type="submit" disabled={busy || resources.length >= 50}>
          {copy.addReference}
        </GlassButton>
      </form>
    </section>
  );
}
function ResourceFields({
  resource,
  busy,
  onSave,
  onCancel,
}: {
  resource: Resource;
  busy: boolean;
  onSave: (resource: Resource) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [url, setUrl] = useState(resource.url);
  const [type, setType] = useState(resource.type);
  const valid = httpUrlSchema.safeParse(url).success;
  const errorId = useId();
  return (
    <form
      className="roadmap-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!valid) return;
        const data = new FormData(event.currentTarget);
        const parsed = resourceSchema.safeParse({
          id: resource.id,
          title: String(data.get("title")),
          url,
          type,
          author: String(data.get("author")) || undefined,
          minutes: data.get("minutes")
            ? Number(data.get("minutes"))
            : undefined,
          free: data.has("free"),
          primary: data.has("primary"),
          note: String(data.get("note")) || undefined,
        });
        if (parsed.success)
          void onSave(parsed.data).then((ok) => {
            if (ok) onCancel();
          });
      }}
    >
      <label>
        {copy.referenceTitle}
        <input
          name="title"
          defaultValue={resource.title}
          required
          maxLength={120}
        />
      </label>
      <label>
        {copy.referenceUrl}
        <input
          name="url"
          value={url}
          type="url"
          required
          aria-invalid={!valid}
          aria-describedby={!valid ? errorId : undefined}
          onChange={(event) => {
            setUrl(event.target.value);
            if (httpUrlSchema.safeParse(event.target.value).success)
              setType(detectResourceType(event.target.value));
          }}
        />
      </label>
      {!valid && (
        <p id={errorId} className="editor-error">
          {en.editor.httpOnly}
        </p>
      )}
      <label>
        {copy.referenceType}
        <select
          value={type}
          onChange={(event) => {
            const next = resourceTypeSchema.safeParse(event.target.value);
            if (next.success) setType(next.data);
          }}
        >
          {resourceTypeSchema.options.map((item) => (
            <option key={item} value={item}>
              {copy.resourceTypes[item]}
            </option>
          ))}
        </select>
      </label>
      <label>
        {copy.author}
        <input name="author" defaultValue={resource.author} maxLength={120} />
      </label>
      <label>
        {copy.minutes}
        <input
          type="number"
          name="minutes"
          min={1}
          step={1}
          defaultValue={resource.minutes}
        />
      </label>
      <label className="editor-checkbox">
        <input type="checkbox" name="free" defaultChecked={resource.free} />
        {copy.free}
      </label>
      <label className="editor-checkbox">
        <input
          type="checkbox"
          name="primary"
          defaultChecked={resource.primary}
        />
        {copy.primary}
      </label>
      <label>
        {copy.referenceNote}
        <textarea name="note" defaultValue={resource.note} maxLength={200} />
      </label>
      <div className="editor-actions">
        <GlassButton type="submit" disabled={busy || !valid}>
          {copy.save}
        </GlassButton>
        <GlassButton variant="quiet" disabled={busy} onClick={onCancel}>
          {copy.cancel}
        </GlassButton>
      </div>
    </form>
  );
}
