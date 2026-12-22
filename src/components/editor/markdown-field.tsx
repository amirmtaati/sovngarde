"use client";
import { useState } from "react";
import { Prose } from "@/components/graph/skill-content";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";

export function MarkdownField({ initial }: { initial?: string }) {
  const [text, setText] = useState(initial ?? "");
  const [preview, setPreview] = useState(false);
  return (
    <section className="editor-markdown">
      <div className="editor-actions">
        <GlassButton
          variant={preview ? "quiet" : "primary"}
          aria-pressed={!preview}
          onClick={() => setPreview(false)}
        >
          {en.editor.write}
        </GlassButton>
        <GlassButton
          variant={preview ? "primary" : "quiet"}
          aria-pressed={preview}
          onClick={() => setPreview(true)}
        >
          {en.editor.preview}
        </GlassButton>
      </div>
      {preview ? (
        <>
          <input type="hidden" name="body" value={text} />
          <Prose text={text} />
        </>
      ) : (
        <label>
          {en.editor.body}
          <textarea
            name="body"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={20000}
            rows={5}
          />
        </label>
      )}
    </section>
  );
}
