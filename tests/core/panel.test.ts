import { expect, test } from "vitest";
import { previewBundle } from "../../src/app/dev/graph/preview-data";
import { advanceSkill } from "../../src/lib/graph/explore";

test("parts start progress, preserve notes, and wait for explicit mastery", () => {
  const id = "sig000000003";
  const bundle = structuredClone(previewBundle);
  const edit = advanceSkill(bundle, id, {
    type: "part",
    id: "signalPart01",
    checked: true,
  });
  expect(edit?.after).toMatchObject({
    status: "in_progress",
    rank: 0,
    partsDone: ["signalPart01"],
  });
  if (!edit) throw Error();
  bundle.progress.push(edit.after);
  const note = advanceSkill(bundle, id, { type: "note", note: "**Review**" });
  if (!note) throw Error();
  bundle.progress = bundle.progress.map((p) =>
    p.nodeId === id ? note.after : p,
  );
  expect(
    advanceSkill(bundle, id, { type: "status", status: "mastered" })?.after,
  ).toMatchObject({ rank: 1, note: "**Review**", partsDone: ["signalPart01"] });
  expect(
    advanceSkill(bundle, id, { type: "part", id: "unknown", checked: true }),
  ).toBeUndefined();
});
test("strict locks allow private notes only and rank edits stay bounded", () => {
  const id = "sig000000006";
  expect(
    advanceSkill(previewBundle, id, { type: "status", status: "mastered" }),
  ).toBeUndefined();
  expect(
    advanceSkill(previewBundle, id, { type: "note", note: "Later" })?.after
      .status,
  ).toBe("not_started");
  expect(
    advanceSkill(previewBundle, "sig000000000", { type: "rank", delta: -1 })
      ?.after,
  ).toMatchObject({ rank: 2, status: "in_progress" });
  expect(
    advanceSkill(previewBundle, "sig000000000", { type: "rank", delta: 1 }),
  ).toBeUndefined();
});
