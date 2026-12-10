import { type Draft, produce } from "immer";
import { temporal } from "zundo";
import { immer } from "zustand/middleware/immer";
import { createStore } from "zustand/vanilla";
import {
  type StructureBundle,
  structureBundleSchema,
} from "../lib/schema/bundles";

type DocumentState = {
  structure: StructureBundle;
  editStructure(edit: (draft: Draft<StructureBundle>) => void): void;
};

export function createDocumentStore(initial: StructureBundle) {
  return createStore<DocumentState>()(
    temporal(
      immer((set, get) => ({
        structure: structureBundleSchema.parse(initial),
        editStructure: (edit) => {
          const previous = get().structure;
          const changed = produce(previous, (draft) => {
            edit(draft);
          });
          if (changed !== previous)
            set({ structure: structureBundleSchema.parse(changed) });
        },
      })),
      {
        limit: 50,
        partialize: ({ structure }) => ({ structure }),
        equality: (a, b) => a.structure === b.structure,
      },
    ),
  );
}
