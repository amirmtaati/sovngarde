"use client";
import { useEffect, useRef } from "react";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import type { NameAction } from "./use-editor-selection";

export function InlineName({
  action,
  busy,
  onSave,
  onCancel,
}: {
  action: NameAction;
  busy: boolean;
  onSave: (title: string) => Promise<void>;
  onCancel: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  return (
    <form
      className="glass-panel editor-name-form roadmap-form"
      onSubmit={(event) => {
        event.preventDefault();
        void onSave(String(new FormData(event.currentTarget).get("title")));
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !busy) {
          event.stopPropagation();
          event.preventDefault();
          onCancel();
        }
      }}
    >
      <label>
        {en.editor.starName}
        <input
          ref={input}
          name="title"
          defaultValue={action.title}
          required
          maxLength={60}
        />
      </label>
      <div className="editor-actions">
        <GlassButton type="submit" disabled={busy}>
          {action.id
            ? en.editor.renameStar
            : action.from
              ? en.editor.linkedStar
              : en.editor.placeStar}
        </GlassButton>
        <GlassButton variant="quiet" disabled={busy} onClick={onCancel}>
          {en.editor.cancel}
        </GlassButton>
      </div>
    </form>
  );
}
