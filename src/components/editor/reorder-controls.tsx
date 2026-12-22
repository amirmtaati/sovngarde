"use client";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";

const mime = "application/x-sovngarde-order";
export function ReorderControls({
  scope,
  id,
  title,
  index,
  length,
  disabled,
  onMove,
}: {
  scope: string;
  id: string;
  title: string;
  index: number;
  length: number;
  disabled: boolean;
  onMove: (id: string, index: number) => void;
}) {
  const copy = en.editor;
  return (
    <div className="editor-reorder">
      <GlassButton
        variant="quiet"
        className="editor-drag-handle"
        aria-label={copy.reorder(title)}
        disabled={disabled}
        draggable={!disabled}
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData(mime, `${scope}:${id}`);
        }}
        onDragOver={(event) => {
          if (!disabled && event.dataTransfer.types.includes(mime)) {
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
          }
        }}
        onDrop={(event) => {
          event.preventDefault();
          const payload = event.dataTransfer.getData(mime);
          const prefix = `${scope}:`;
          if (!disabled && payload.startsWith(prefix))
            onMove(payload.slice(prefix.length), index);
        }}
        onKeyDown={(event) => {
          if (disabled || !event.altKey) return;
          if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            onMove(id, index + (event.key === "ArrowUp" ? -1 : 1));
          }
        }}
      >
        ⋮⋮
      </GlassButton>
      <GlassButton
        variant="quiet"
        disabled={disabled || index === 0}
        onClick={() => onMove(id, index - 1)}
        aria-label={`${copy.moveUp}: ${title}`}
      >
        ↑
      </GlassButton>
      <GlassButton
        variant="quiet"
        disabled={disabled || index === length - 1}
        onClick={() => onMove(id, index + 1)}
        aria-label={`${copy.moveDown}: ${title}`}
      >
        ↓
      </GlassButton>
    </div>
  );
}
