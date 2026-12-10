import type { Edge, SkillNode } from "../schema/records";

type Dependency = Pick<Edge, "from" | "to" | "kind">;
type GraphNode = Pick<SkillNode, "id" | "x" | "title">;

export function indexDependencies<T extends Dependency>(
  edges: readonly T[],
  key: "from" | "to",
) {
  const index = new Map<string, T[]>();
  for (const edge of edges) {
    if (edge.kind !== "requires") continue;
    const adjacent = index.get(edge[key]);
    if (adjacent) adjacent.push(edge);
    else index.set(edge[key], [edge]);
  }
  return index;
}

export function wouldCreateCycle(
  edges: readonly Dependency[],
  from: string,
  to: string,
) {
  const outgoing = indexDependencies(edges, "from");
  const pending = [to];
  const visited = new Set<string>();
  for (const id of pending) {
    if (id === from) return true;
    if (visited.has(id)) continue;
    visited.add(id);
    for (const edge of outgoing.get(id) ?? []) pending.push(edge.to);
  }
  return false;
}

export function findCycle(edges: readonly Dependency[]): string[] | undefined {
  const outgoing = indexDependencies(edges, "from");
  const complete = new Set<string>();
  for (const start of outgoing.keys()) {
    if (complete.has(start)) continue;
    const active = new Map<string, number>();
    const stack: { id: string; next: Iterator<Dependency> }[] = [];
    function enter(id: string) {
      active.set(id, stack.length);
      stack.push({ id, next: (outgoing.get(id) ?? []).values() });
    }

    enter(start);
    while (stack.length) {
      const current = stack.at(-1);
      if (!current) break;
      const next = current.next.next();
      if (next.done) {
        complete.add(current.id);
        active.delete(current.id);
        stack.pop();
        continue;
      }

      const target = next.value.to;
      const earlier = active.get(target);
      if (earlier !== undefined)
        return [...stack.slice(earlier).map(({ id }) => id), target];
      if (!complete.has(target)) enter(target);
    }
  }
  return undefined;
}

export function compareNodes(a: GraphNode, b: GraphNode) {
  return (
    a.x - b.x ||
    a.title.localeCompare(b.title, "en") ||
    a.id.localeCompare(b.id, "en")
  );
}

export function analyzeTopology<T extends GraphNode>(
  nodes: readonly T[],
  edges: readonly Dependency[],
) {
  const byId = new Set(nodes.map(({ id }) => id));
  const local = edges.filter(({ from, to }) => byId.has(from) && byId.has(to));
  const outgoing = indexDependencies(local, "from");
  const incoming = indexDependencies(local, "to");
  const remaining = new Map(
    nodes.map(({ id }) => [id, incoming.get(id)?.length ?? 0]),
  );
  const queue = nodes
    .filter(({ id }) => !remaining.get(id))
    .map(({ id }) => id);
  const depth = new Map<string, number>();
  const rootDistance = new Map<string, number>();
  for (const id of queue) {
    const longest = depth.get(id) ?? 0;
    const shortest = rootDistance.get(id) ?? 0;
    for (const edge of outgoing.get(id) ?? []) {
      depth.set(edge.to, Math.max(longest + 1, depth.get(edge.to) ?? 0));
      rootDistance.set(
        edge.to,
        Math.min(shortest + 1, rootDistance.get(edge.to) ?? Infinity),
      );
      const count = (remaining.get(edge.to) ?? 0) - 1;
      remaining.set(edge.to, count);
      if (!count) queue.push(edge.to);
    }
  }

  if (queue.length !== nodes.length)
    throw new RangeError("Cannot order cyclic prerequisites.");
  const order = [...nodes].sort(
    (a, b) =>
      (depth.get(a.id) ?? 0) - (depth.get(b.id) ?? 0) || compareNodes(a, b),
  );
  return { order, depth, rootDistance, incoming, outgoing };
}

export function topologicalOrder<T extends GraphNode>(
  nodes: readonly T[],
  edges: readonly Dependency[],
) {
  return analyzeTopology(nodes, edges).order;
}
