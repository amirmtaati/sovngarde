import { expect, test } from "vitest";
import { previewBundle } from "../../src/app/dev/graph/preview-data";
import { advanceSkill, tierIndex } from "../../src/lib/graph/explore";

test("strict, soft and free locks govern advancement", () => {
  const bundle = structuredClone(previewBundle);
  const id = "sig000000006";
  expect(advanceSkill(bundle, id)).toBeUndefined();
  bundle.roadmap.settings.lockMode = "soft";
  expect(advanceSkill(bundle, id)?.override).toBe(true);
  bundle.roadmap.settings.lockMode = "free";
  expect(advanceSkill(bundle, id)?.override).toBe(false);
});
test("a single-rank skill starts, masters, and stops advancing", () => {
  const bundle = structuredClone(previewBundle);
  const id = "sig000000003";
  const first = advanceSkill(bundle, id);
  expect(first?.after.status).toBe("in_progress");
  if (!first) throw Error();
  bundle.progress.push(first.after);
  const last = advanceSkill(bundle, id);
  expect(last?.after.rank).toBe(1);
  expect(last?.after.status).toBe("mastered");
  if (!last) throw Error();
  bundle.progress = bundle.progress
    .filter((p) => p.nodeId !== id)
    .concat(last.after);
  expect(advanceSkill(bundle, id)).toBeUndefined();
  expect([0, 24, 25, 49, 50, 74, 75, 99, 100].map(tierIndex)).toEqual([
    0, 0, 1, 1, 2, 2, 3, 3, 4,
  ]);
});
