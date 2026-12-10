import { createStore } from "zustand/vanilla";
import type { Point } from "../lib/schema/records";

type Mode = "explore" | "edit";
type ViewState = {
  mode: Mode;
  selectedNodeId: string | null;
  setMode(mode: Mode): void;
  selectNode(id: string | null): void;
};

type Camera = Point & { k: number };
type CameraState = {
  camera: Camera;
  setCamera(camera: Camera): void;
};

export function createViewStore() {
  return createStore<ViewState>()((set) => ({
    mode: "explore",
    selectedNodeId: null,
    setMode: (mode) => set({ mode }),
    selectNode: (selectedNodeId) => set({ selectedNodeId }),
  }));
}

export function createCameraStore() {
  return createStore<CameraState>()((set) => ({
    camera: { x: 0, y: 0, k: 1 },
    setCamera: ({ x, y, k }) =>
      set({ camera: { x, y, k: Math.min(3, Math.max(0.25, k)) } }),
  }));
}
