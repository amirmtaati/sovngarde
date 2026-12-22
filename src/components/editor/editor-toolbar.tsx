"use client";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import type { Tool } from "./editor-canvas";
import type { useEditorDocument } from "./use-editor-session";

const copy = en.editor;
export function EditorToolbar({
  editor,
  hasGroup,
  tool,
  chooseTool,
  snap,
  grid,
  toggleSnap,
  toggleGrid,
  selectedCount,
  add,
  layout,
  selectAll,
  duplicate,
  remove,
}: {
  editor: ReturnType<typeof useEditorDocument>;
  hasGroup: boolean;
  tool: Tool;
  chooseTool: (tool: Tool) => void;
  snap: boolean;
  grid: boolean;
  toggleSnap: () => void;
  toggleGrid: () => void;
  selectedCount: number;
  add: () => void;
  layout: () => void;
  selectAll: () => void;
  duplicate: () => void;
  remove: () => void;
}) {
  const blocked = editor.saving || editor.failed;
  return (
    <section className="glass-panel editor-toolbar" aria-label={copy.tools}>
      {hasGroup && (
        <>
          {(["select", "add", "connect", "pan"] as const).map((item) => (
            <GlassButton
              key={item}
              variant={tool === item ? "primary" : "quiet"}
              aria-pressed={tool === item}
              disabled={blocked}
              onClick={() => chooseTool(item)}
            >
              {copy[item]}
            </GlassButton>
          ))}
          <span className="editor-tool-divider" />
          <GlassButton disabled={blocked} variant="quiet" onClick={add}>
            {copy.addCenter}
          </GlassButton>
          <GlassButton disabled={blocked} variant="quiet" onClick={layout}>
            {copy.layout}
          </GlassButton>
          <GlassButton disabled={blocked} variant="quiet" onClick={selectAll}>
            {copy.selectAll}
          </GlassButton>
          <GlassButton
            disabled={blocked || !selectedCount}
            variant="quiet"
            onClick={duplicate}
          >
            {copy.duplicate}
          </GlassButton>
          <GlassButton
            disabled={blocked || !selectedCount}
            variant="quiet"
            onClick={remove}
          >
            {copy.deleteSelection}
          </GlassButton>
          <span className="editor-tool-divider" />
          <GlassButton
            variant={snap ? "primary" : "quiet"}
            aria-pressed={snap}
            onClick={toggleSnap}
          >
            {copy.snap}
          </GlassButton>
          <GlassButton
            variant={grid ? "primary" : "quiet"}
            aria-pressed={grid}
            onClick={toggleGrid}
          >
            {copy.grid}
          </GlassButton>
        </>
      )}
      <GlassButton
        variant="quiet"
        disabled={blocked || !editor.undoCount}
        onClick={() => void editor.undo()}
      >
        {copy.undo}
      </GlassButton>
      <GlassButton
        variant="quiet"
        disabled={blocked || !editor.redoCount}
        onClick={() => void editor.redo()}
      >
        {copy.redo}
      </GlassButton>
      {editor.failed && (
        <GlassButton
          disabled={editor.saving}
          onClick={() => void editor.retry()}
        >
          {copy.retry}
        </GlassButton>
      )}
    </section>
  );
}
