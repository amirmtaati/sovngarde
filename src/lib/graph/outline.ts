import { httpUrlSchema, type ResourceType } from "../schema/records";
import { detectResourceType } from "./resource-type";

type OutlineResource = { title: string; url: string; type: ResourceType };
type OutlineNode = {
  key: number;
  constellationKey: number;
  title: string;
  resources: OutlineResource[];
  tier?: number;
  maxRank?: number;
  estimateHours?: number;
};

export function parseOutline(
  text: string,
  options: { singleConstellationTitle?: string } = {},
) {
  const constellations: { key: number; title: string }[] = [];
  const nodes: OutlineNode[] = [];
  const edges: { from: number; to: number; kind: "requires" }[] = [];
  const errors: { line: number; message: string }[] = [];
  const stack: {
    indent: number;
    key: number;
    constellationKey: number;
    isNode: boolean;
  }[] = [];
  const single = options.singleConstellationTitle?.trim();
  if (single) constellations.push({ key: 0, title: single });

  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    if (!raw.trim()) continue;
    const line = index + 1;
    const error = (message: string) => errors.push({ line, message });
    const bullet = /^(\s*)[-*+]\s+(.+)$/.exec(raw);
    const indentation = bullet?.[1];
    const label = bullet?.[2];
    if (indentation === undefined || !label) {
      error("Expected a Markdown list item.");
      continue;
    }
    const indent = indentation.replace(/\t/g, "    ").length;
    while ((stack.at(-1)?.indent ?? -1) >= indent) stack.pop();
    const parent = stack.at(-1);
    if (!parent && indent !== 0) {
      error("Indented item has no parent.");
      continue;
    }
    const constellationKey = single ? 0 : (parent?.constellationKey ?? line);
    const isNode = Boolean(single || parent);
    const resources: OutlineResource[] = [];
    function addResource(title: string, url: string) {
      const result = httpUrlSchema.safeParse(url);
      if (!result.success) error("Resource URLs must use HTTP or HTTPS.");
      else
        resources.push({
          title: title.trim() || new URL(result.data).hostname,
          url: result.data,
          type: detectResourceType(result.data),
        });
    }
    let decorated = label.replace(
      /\[link:\s*([^\]]+)\]/gi,
      (_, url: string) => {
        addResource("", url.trim());
        return "";
      },
    );
    decorated = decorated.replace(
      /\[([^\]]+)\]\(([^\s()]+(?:\([^()]*\)[^\s()]*)*)\)/g,
      (_, title: string, url: string) => {
        addResource(title, url);
        return title;
      },
    );
    const options: Pick<OutlineNode, "tier" | "maxRank" | "estimateHours"> = {};
    const keys = {
      tier: "tier",
      rank: "maxRank",
      hours: "estimateHours",
    } as const;
    decorated = decorated.replace(
      /\{(tier|rank|hours):\s*([^}]+)\}/g,
      (_, key: keyof typeof keys, value: string) => {
        const numeric = Number(value.trim());
        const valid =
          Number.isFinite(numeric) &&
          numeric > 0 &&
          (key === "hours" ||
            (Number.isInteger(numeric) && numeric <= (key === "tier" ? 4 : 5)));
        if (!valid) error(`Invalid ${key} value.`);
        else options[keys[key]] = numeric;
        return "";
      },
    );
    const title = decorated.replace(/\p{Cc}/gu, "").trim();
    if (!title || title.length > (isNode ? 60 : 80)) {
      error("Item title is missing or too long.");
      continue;
    }
    if (isNode) {
      nodes.push({ key: line, constellationKey, title, resources, ...options });
      if (parent?.isNode)
        edges.push({ from: parent.key, to: line, kind: "requires" });
    } else {
      if (resources.length || Object.keys(options).length)
        error("Place resources and node attributes on a skill.");
      constellations.push({ key: line, title });
    }
    stack.push({ indent, key: line, constellationKey, isNode });
  }
  return { constellations, nodes, edges, errors };
}
