"use client";
import Link from "next/link";
import { useState } from "react";
import { GlassButton } from "@/components/ui/glass-button";
import { en } from "@/copy/en";
import { autoLayout, constrainPoint } from "@/lib/graph/editor";
import type { RoadmapBundle } from "@/lib/schema/bundles";
import type { Point } from "@/lib/schema/records";
import { ConstellationSettings } from "./constellation-settings";
import { EdgeInspector } from "./edge-inspector";
import { EditorCanvas } from "./editor-canvas";
import { EditorGalaxy } from "./editor-galaxy";
import { EditorToolbar } from "./editor-toolbar";
import { SkillInspector } from "./skill-inspector";
import { useEditorSelection } from "./use-editor-selection";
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
  const group = structure.constellations.find(
    (group) => group.id === constellationId,
  );
  const nodes = structure.nodes.filter(
    (node) => node.constellationId === group?.id,
  );
  const selection = useEditorSelection(editor, group, nodes, onExplore);
  const { tool, selected, source, edge } = selection;
  const node =
    selected.length === 1
      ? nodes.find((node) => node.id === selected[0])
      : undefined;
  const [outline, setOutline] = useState<Point[]>();
  const base = `/r/${structure.roadmap.id}`;
  const blocked = saving || failed;

  function finishOutline() {
    if (!group || !outline) return;
    void edit((draft) => {
      const target = draft.constellations.find((item) => item.id === group.id);
      if (target) target.outline = outline.map((p) => [p.x, p.y]);
    }).then((ok) => {
      if (ok) setOutline(undefined);
    });
  }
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
          {group && (
            <ConstellationSettings
              group={group}
              edit={edit}
              busy={blocked}
              onDraw={() => {
                selection.chooseTool("select");
                setOutline([]);
              }}
            />
          )}
          <GlassButton disabled={blocked} onClick={onExplore}>
            {copy.explore}
          </GlassButton>
        </div>
      </header>
      <EditorToolbar
        editor={editor}
        hasGroup={Boolean(group)}
        tool={tool}
        chooseTool={(next) => {
          setOutline(undefined);
          selection.chooseTool(next);
        }}
        snap={selection.snap}
        grid={selection.grid}
        toggleSnap={selection.toggleSnap}
        toggleGrid={selection.toggleGrid}
        selectedCount={selected.length}
        add={selection.addCenter}
        layout={() => {
          if (group) void edit((draft) => autoLayout(draft, group.id));
        }}
        selectAll={selection.selectAll}
        duplicate={selection.duplicate}
        remove={selection.remove}
      />
      {error && (
        <p className="editor-error" role="alert">
          {error}
        </p>
      )}
      {group ? (
        <div className="editor-layout">
          <section className="glass-panel editor-canvas-panel">
            <p className="editor-hint">
              {outline
                ? copy.outlineHint
                : tool === "add"
                  ? copy.addHint
                  : tool === "connect"
                    ? source
                      ? copy.chooseTarget
                      : copy.connectHint
                    : tool === "select"
                      ? copy.selectHint
                      : copy.pan}
            </p>
            {outline && (
              <div className="editor-actions">
                <GlassButton
                  disabled={blocked || outline.length < 2}
                  onClick={finishOutline}
                >
                  {copy.finishOutline}
                </GlassButton>
                <GlassButton
                  variant="quiet"
                  onClick={() => setOutline(undefined)}
                >
                  {copy.cancel}
                </GlassButton>
              </div>
            )}
            <EditorCanvas
              group={group}
              nodes={nodes}
              edges={structure.edges}
              tool={tool}
              selected={selected}
              source={source}
              selectedEdge={edge?.id}
              snap={selection.snap}
              grid={selection.grid}
              disabled={blocked}
              actions={{
                onChoose: selection.choose,
                onSelect: selection.select,
                onAdd: selection.place,
                onConnect: selection.connect,
                onStartConnect: selection.beginConnection,
                onOutlinePoint: outline
                  ? (point) =>
                      setOutline((previous) =>
                        previous && previous.length < 500
                          ? [
                              ...previous,
                              constrainPoint(
                                point,
                                group.bounds,
                                selection.snap,
                              ),
                            ]
                          : previous,
                      )
                  : undefined,
              }}
              onSelectEdge={selection.selectEdge}
              onRename={selection.rename}
              nameAction={selection.nameAction}
              onSaveName={selection.commitName}
              onCancelName={selection.dismissName}
              outlinePoints={outline}
              edit={edit}
            />
            <section className="editor-skill-list" aria-label={copy.skills}>
              {nodes.map((skill) => (
                <GlassButton
                  key={skill.id}
                  variant="quiet"
                  disabled={blocked}
                  aria-pressed={selected.includes(skill.id)}
                  onClick={(event) =>
                    selection.choose(skill.id, event.shiftKey)
                  }
                >
                  {skill.title}
                </GlassButton>
              ))}
            </section>
          </section>
          <aside className="glass-panel editor-inspector">
            {edge ? (
              <EdgeInspector
                edge={edge}
                nodes={structure.nodes}
                edit={edit}
                busy={blocked}
              />
            ) : node ? (
              <SkillInspector
                key={JSON.stringify({ ...node, x: 0, y: 0 })}
                node={node}
                structure={structure}
                edit={edit}
                busy={blocked}
                onSelectEdge={selection.selectEdge}
              />
            ) : selected.length > 1 ? (
              <>
                <h2>{copy.selectedCount(selected.length)}</h2>
                <p>{copy.selectHint}</p>
                <GlassButton disabled={blocked} onClick={selection.duplicate}>
                  {copy.duplicate}
                </GlassButton>
                <GlassButton
                  disabled={blocked}
                  variant="quiet"
                  onClick={selection.remove}
                >
                  {copy.deleteSelection}
                </GlassButton>
              </>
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
