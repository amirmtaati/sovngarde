import { immer } from "zustand/middleware/immer";
import { createStore } from "zustand/vanilla";
import { type NodeProgress, nodeProgressSchema } from "../lib/schema/records";

type ProgressState = {
  items: NodeProgress[];
  putProgress(item: NodeProgress): void;
};

export function createProgressStore(
  roadmapId: string,
  initial: NodeProgress[],
) {
  function parse(item: NodeProgress) {
    const next = nodeProgressSchema.parse(item);
    if (next.roadmapId !== roadmapId)
      throw new RangeError("Progress belongs to another roadmap.");
    return next;
  }

  return createStore<ProgressState>()(
    immer((set) => ({
      items: initial.map(parse),
      putProgress: (input) => {
        const item = parse(input);
        set((state) => {
          const index = state.items.findIndex(
            ({ nodeId }) => nodeId === item.nodeId,
          );
          if (index < 0) state.items.push(item);
          else state.items[index] = item;
        });
      },
    })),
  );
}
