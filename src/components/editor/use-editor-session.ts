"use client";
import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { en } from "@/copy/en";
import type { RoadmapBundle, StructureBundle } from "@/lib/schema/bundles";
import { SovngardeDatabase } from "@/lib/storage/database";
import { DexieRepository } from "@/lib/storage/dexie-repository";
import { createRoadmapSession } from "@/stores/roadmap-session";

type Session = ReturnType<typeof createRoadmapSession>;
export type Edit = (
  mutation: (draft: StructureBundle) => void,
) => Promise<boolean>;

export function useEditorSession(bundle: RoadmapBundle) {
  const [initial] = useState(bundle);
  const [session, setSession] = useState<Session>();
  const [error, setError] = useState("");
  useEffect(() => {
    const db = new SovngardeDatabase();
    const next = createRoadmapSession(new DexieRepository(db), initial, () =>
      setError(en.editor.saveError),
    );
    setSession(next);
    return () => {
      void next
        .close()
        .catch(() => undefined)
        .finally(() => db.close());
    };
  }, [initial]);
  return { session, error, setError };
}

export function useEditorDocument(
  session: Session,
  error: string,
  setError: (message: string) => void,
) {
  const structure = useStore(session.document, (state) => state.structure);
  const undoCount = useStore(
    session.document.temporal,
    (state) => state.pastStates.length,
  );
  const redoCount = useStore(
    session.document.temporal,
    (state) => state.futureStates.length,
  );
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);

  async function run(action: () => void) {
    if (busy.current) return false;
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      action();
      try {
        await session.flush();
        setFailed(false);
        return true;
      } catch {
        setFailed(true);
        setError(en.editor.saveError);
        return false;
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : en.editor.invalid);
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return {
    structure,
    undoCount,
    redoCount,
    saving,
    failed,
    error,
    edit: ((mutation) =>
      run(() => session.document.getState().editStructure(mutation))) as Edit,
    undo: () => run(() => session.document.temporal.getState().undo()),
    redo: () => run(() => session.document.temporal.getState().redo()),
    retry: () => run(() => undefined),
  };
}
