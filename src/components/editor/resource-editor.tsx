"use client";
import { nanoid } from "nanoid";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import { detectResourceType } from "@/lib/graph/resource-type";
import { httpUrlSchema, type Resource } from "@/lib/schema/records";

const copy = en.editor;
export function ResourceEditor({
  resources,
  busy,
  onChange,
}: {
  resources: Resource[];
  busy: boolean;
  onChange: (update: (items: Resource[]) => void) => Promise<boolean>;
}) {
  return (
    <section className="editor-subsection">
      <h3>{copy.references}</h3>
      {resources.map((resource) => (
        <div key={resource.id} className="editor-reference">
          <a
            href={resource.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
          >
            {resource.title}
          </a>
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
      ))}
      <form
        className="roadmap-form"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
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
        <GlassButton type="submit" disabled={busy}>
          {copy.addReference}
        </GlassButton>
      </form>
    </section>
  );
}
