import type { KeyboardEvent } from "react";
import type { SceneNode } from "@/lib/graph/scene";
import { nodeLabel } from "./node-glyph";
import type { useHold } from "./use-hold";
export function NodeTarget({
  node,
  prefix,
  active,
  blocked,
  hold,
  setFocusId,
  setHoverId,
  select,
  onNodeKey,
}: {
  node: SceneNode;
  prefix: string;
  active: boolean;
  blocked: boolean;
  hold: ReturnType<typeof useHold>;
  setFocusId: (id: string) => void;
  setHoverId: (id: string | null) => void;
  select: (id: string) => void;
  onNodeKey: (e: KeyboardEvent<Element>, node: SceneNode) => void;
}) {
  return (
    <a
      className="graph-node-link"
      data-node-hit={node.id}
      href={`?node=${node.id}`}
      aria-label={nodeLabel(node)}
      tabIndex={active ? 0 : -1}
      onFocus={() => setFocusId(node.id)}
      onPointerEnter={() => setHoverId(node.id)}
      onBlur={hold.cancel}
      onPointerDown={(e) => {
        if (e.button === 0 && e.isPrimary && !blocked)
          hold.start(node.id, { x: e.clientX, y: e.clientY });
      }}
      onPointerMove={(e) => hold.move(e.clientX, e.clientY)}
      onKeyUp={(e) => {
        if (e.key === " ") {
          e.preventDefault();
          hold.cancel();
        }
      }}
      onPointerLeave={() => {
        setHoverId(null);
        hold.cancel();
      }}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
          return;
        event.preventDefault();
        event.currentTarget.focus({ preventScroll: true });
        select(node.id);
      }}
      onKeyDown={(event) => onNodeKey(event, node)}
    >
      <circle
        id={`${prefix}-skill-${node.id}`}
        className="graph-hit-target"
        data-tier={node.tier}
        data-kind={node.kind}
        cx={node.x}
        cy={node.y}
        r="22"
      />
    </a>
  );
}
