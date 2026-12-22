"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import { addSkill, autoLayout, connectSkills } from "@/lib/graph/editor";
import type { RoadmapBundle } from "@/lib/schema/bundles";
import type { Point } from "@/lib/schema/records";
import { EditorCanvas, type Tool } from "./editor-canvas";
import { EditorGalaxy } from "./editor-galaxy";
import { SkillInspector } from "./skill-inspector";
import { useEditorDocument, useEditorSession } from "./use-editor-session";

const copy = en.editor;
type Props = {
  bundle: RoadmapBundle;
  constellationId?: string;
  onExplore: () => void;
};

export function EditorWorkspace(props: Props) {
  const state = useEditorSession(props.bundle);
  if (!state.session) return <p role="status">{en.graph.loading}</p>;
  return (
    <Workspace
      {...props}
      session={state.session}
      error={state.error}
      setError={state.setError}
    />
  );
}

function Workspace({
  constellationId,
  onExplore,
  session,
  error,
  setError,
}: Props & {
  session: NonNullable<ReturnType<typeof useEditorSession>["session"]>;
  error: string;
  setError: (message: string) => void;
}) {
  const editor = useEditorDocument(session, error, setError);
  const { structure, saving, failed, edit } = editor;
  const [tool, setTool] = useState<Tool>("select");
  const [selected, setSelected] = useState<string>();
  const [source, setSource] = useState<string>();
  const group = structure.constellations.find(
    (group) => group.id === constellationId,
  );
  const nodes = structure.nodes.filter(
    (node) => node.constellationId === group?.id,
  );
  const node = nodes.find((node) => node.id === selected);
  const base = `/r/${structure.roadmap.id}`;
  const blocked = saving || failed;

  function chooseTool(next: Tool) {
    setTool(next);
    setSource(undefined);
  }
  function add(point?: Point) {
    if (!group || blocked) return;
    let id = "";
    void edit((draft) => {
      id = addSkill(draft, group.id, copy.newSkill, point);
    });
    if (id) {
      setSelected(id);
      chooseTool("select");
    }
  }
  function choose(id: string) {
    if (blocked) return;
    if (tool !== "connect") {
      setSelected(id);
      return;
    }
    if (!source) {
      setSource(id);
      setSelected(id);
    } else
      void edit((draft) => connectSkills(draft, source, id)).then((ok) => {
        if (ok) {
          setSource(undefined);
          setSelected(id);
        }
      });
  }

  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if (
        event.repeat ||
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
        return;
      }
      if (event.altKey || blocked) return;
      if (key === "e") {
        event.preventDefault();
        onExplore();
      } else if (key === "escape") {
        setSelected(undefined);
        setSource(undefined);
      } else if (key === "v") chooseTool("select");
      else if (key === "n") chooseTool("add");
      else if (key === "c") chooseTool("connect");
      else if (key === "h") chooseTool("pan");
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  });

  return (
    <main className="editor-page">
      <header className="editor-header">
        <div>
          <nav className="editor-breadcrumb">
            <Link
              href="/"
              aria-disabled={blocked}
              onClick={(event) => {
                if (blocked) event.preventDefault();
              }}
            >
              {en.graph.back}
            </Link>
            {group && (
              <Link
                href={`${base}?mode=edit`}
                aria-disabled={blocked}
                onClick={(event) => {
                  if (blocked) event.preventDefault();
                }}
              >
                {structure.roadmap.title}
              </Link>
            )}
          </nav>
          <h1>{group?.title ?? structure.roadmap.title}</h1>
        </div>
        <div className="editor-actions">
          <span role="status">
            {saving ? copy.saving : failed ? copy.saveError : copy.saved}
          </span>
          <GlassButton disabled={blocked} onClick={onExplore}>
            {copy.explore}
          </GlassButton>
        </div>
      </header>
      <section className="glass-panel editor-toolbar" aria-label={copy.tools}>
        {group &&
          (["select", "add", "connect", "pan"] as const).map((item) => (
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
        {group && (
          <>
            <GlassButton disabled={blocked} onClick={() => add()}>
              {copy.addCenter}
            </GlassButton>
            <GlassButton
              disabled={blocked}
              onClick={() => void edit((draft) => autoLayout(draft, group.id))}
            >
              {copy.layout}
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
        {failed && (
          <GlassButton disabled={saving} onClick={() => void editor.retry()}>
            {copy.retry}
          </GlassButton>
        )}
      </section>
      {error && (
        <p className="editor-error" role="alert">
          {error}
        </p>
      )}
      {group ? (
        <div className="editor-layout">
          <section className="glass-panel editor-canvas-panel">
            <p className="editor-hint">
              {tool === "add"
                ? copy.addHint
                : tool === "connect"
                  ? source
                    ? copy.chooseTarget
                    : copy.connectHint
                  : copy.select}
            </p>
            <EditorCanvas
              group={group}
              nodes={nodes}
              edges={structure.edges}
              tool={tool}
              selected={node?.id}
              source={source}
              disabled={blocked}
              onChoose={choose}
              onAdd={add}
              edit={edit}
            />
            <section className="editor-skill-list" aria-label={copy.skills}>
              {nodes.map((skill) => (
                <GlassButton
                  key={skill.id}
                  variant="quiet"
                  disabled={blocked}
                  aria-pressed={selected === skill.id}
                  onClick={() => choose(skill.id)}
                >
                  {skill.title}
                </GlassButton>
              ))}
            </section>
          </section>
          <aside className="glass-panel editor-inspector">
            {node ? (
              <SkillInspector
                key={JSON.stringify({ ...node, x: 0, y: 0 })}
                node={node}
                structure={structure}
                edit={edit}
                busy={blocked}
              />
            ) : (
              <p>{copy.pickSkill}</p>
            )}
          </aside>
        </div>
      ) : (
        <EditorGalaxy structure={structure} edit={edit} busy={blocked} />
      )}
    </main>
  );
}
