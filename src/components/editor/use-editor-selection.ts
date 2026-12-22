"use client";
import { useEffect, useState } from "react";
import { en } from "@/copy/en";
import {
  addSkill,
  connectSkills,
  duplicateSkills,
  removeSkills,
} from "@/lib/graph/editor";
import type { Constellation, Point, SkillNode } from "@/lib/schema/records";
import type { Tool } from "./editor-canvas";
import type { useEditorDocument } from "./use-editor-session";

export type NameAction =
  | { point: Point; from?: string; id?: never; title: string }
  | { id: string; point: Point; title: string; from?: never };
export function useEditorSelection(
  editor: ReturnType<typeof useEditorDocument>,
  group: Constellation | undefined,
  nodes: SkillNode[],
  onExplore: () => void,
) {
  const [tool, setTool] = useState<Tool>("select");
  const [selection, setSelection] = useState<string[]>(() => {
    const id =
      typeof location !== "undefined"
        ? new URLSearchParams(location.search).get("node")
        : null;
    return id && nodes.some((node) => node.id === id) ? [id] : [];
  });
  const [edgeId, setEdgeId] = useState<string>();
  const [source, setSource] = useState<string>();
  const [snap, setSnap] = useState(true);
  const [grid, setGrid] = useState(true);
  const [nameAction, setNameAction] = useState<NameAction>();
  const { edit, saving, failed, structure } = editor;
  const blocked = saving || failed;
  const selected = selection.filter((id) =>
    nodes.some((node) => node.id === id),
  );
  const edge = structure.edges.find((item) => item.id === edgeId);

  function chooseTool(next: Tool) {
    setTool(next);
    setSource(undefined);
    setNameAction(undefined);
  }
  function select(ids: string[], additive = false) {
    setSelection((previous) =>
      additive ? [...new Set([...previous, ...ids])] : ids,
    );
    setEdgeId(undefined);
    setNameAction(undefined);
  }
  function selectEdge(id: string) {
    setSelection([]);
    setEdgeId(id);
    setSource(undefined);
    setNameAction(undefined);
  }
  function beginConnection(id: string) {
    setTool("connect");
    select([id]);
    setSource(id);
  }
  function connect(from: string, to: string) {
    if (blocked) return;
    void edit((draft) => connectSkills(draft, from, to)).then((ok) => {
      if (ok) {
        setSource(undefined);
        select([to]);
      }
    });
  }
  function choose(id: string, additive = false, preserve = false) {
    if (blocked) return;
    if (tool !== "connect") {
      const next = additive
        ? selected.includes(id)
          ? selected.filter((value) => value !== id)
          : [...selected, id]
        : preserve && selected.includes(id)
          ? selected
          : [id];
      select(next);
      return next;
    }
    if (!source) {
      setSource(id);
      select([id]);
    } else connect(source, id);
  }
  function addCenter() {
    if (!group || blocked) return;
    let id = "";
    void edit((draft) => {
      id = addSkill(draft, group.id, en.editor.newSkill, undefined, snap);
    });
    if (id) {
      select([id]);
      chooseTool("select");
    }
  }
  function place(point: Point, from?: string, bypassSnap = false) {
    if (!group || blocked) return;
    const snapped = snap && !bypassSnap;
    setNameAction({
      point: snapped
        ? { x: Math.round(point.x / 20) * 20, y: Math.round(point.y / 20) * 20 }
        : point,
      from,
      title: "",
    });
  }
  function rename(id: string) {
    const node = nodes.find((item) => item.id === id);
    if (!node || blocked) return;
    select([id]);
    setNameAction({ id, point: node, title: node.title });
  }
  async function commitName(title: string) {
    if (!nameAction || !group || blocked) return;
    const action = nameAction;
    let id = action.id;
    const ok = await edit((draft) => {
      if (action.id) {
        const node = draft.nodes.find((item) => item.id === action.id);
        if (node) node.title = title;
      } else {
        const created = addSkill(draft, group.id, title, action.point, false);
        id = created;
        if (action.from) connectSkills(draft, action.from, created);
      }
    });
    if (ok && id) {
      select([id]);
      chooseTool("select");
    }
  }
  function duplicate() {
    if (!selected.length || blocked) return;
    let ids: string[] = [];
    void edit((draft) => {
      ids = duplicateSkills(draft, selected);
    }).then((ok) => {
      if (ok) select(ids);
    });
  }
  function remove() {
    if (blocked) return;
    if (edge) {
      void edit((draft) => {
        draft.edges = draft.edges.filter((item) => item.id !== edge.id);
      }).then((ok) => {
        if (ok) select([]);
      });
    } else if (
      selected.length &&
      window.confirm(en.editor.confirmSelection(selected.length))
    ) {
      void edit((draft) => removeSkills(draft, selected)).then((ok) => {
        if (ok) select([]);
      });
    }
  }

  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        (event.target instanceof Element &&
          Boolean(event.target.closest("[role=dialog]"))) ||
        (event.target instanceof HTMLElement &&
          (event.target.matches("input,textarea,select") ||
            event.target.isContentEditable))
      )
        return;
      const key = event.key.toLowerCase();
      if (event.ctrlKey || event.metaKey) {
        if (key === "z" && !blocked) {
          event.preventDefault();
          void (event.shiftKey ? editor.redo() : editor.undo());
        }
        if (key === "s") {
          event.preventDefault();
          if (!saving) void editor.retry();
        }
        if (group && key === "a" && !blocked) {
          event.preventDefault();
          select(nodes.map((node) => node.id));
        }
        if (group && key === "d" && !blocked) {
          event.preventDefault();
          duplicate();
        }
        return;
      }
      if (event.altKey || blocked) return;
      if (key === "e") {
        event.preventDefault();
        onExplore();
      } else if (key === "escape") {
        if (nameAction) setNameAction(undefined);
        else {
          select([]);
          setSource(undefined);
        }
      } else if (key === "delete" || key === "backspace") {
        if (selected.length || edge) {
          event.preventDefault();
          remove();
        }
      } else if (key === "v") chooseTool("select");
      else if (key === "n") chooseTool("add");
      else if (key === "c") chooseTool("connect");
      else if (key === "h") chooseTool("pan");
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  });
  return {
    tool,
    chooseTool,
    selected,
    source,
    edge,
    snap,
    grid,
    toggleSnap: () => setSnap((value) => !value),
    toggleGrid: () => setGrid((value) => !value),
    select,
    selectEdge,
    choose,
    connect,
    beginConnection,
    addCenter,
    place,
    rename,
    nameAction,
    commitName,
    dismissName: () => setNameAction(undefined),
    duplicate,
    remove,
    selectAll: () => select(nodes.map((node) => node.id)),
  };
}
