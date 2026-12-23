import { Grid } from "./grid.js";
import { MinHeap } from "./heap.js";
import { Queue, Stack } from "./frontier.js";

export const algorithms = [
  "bfs",
  "dfs",
  "dijkstra",
  "astar",
  "greedy",
  "bidirectional",
] as const;
export type Algorithm = (typeof algorithms)[number];
type Side = "start" | "goal";
export type SearchEvent =
  | {
      type: "discover" | "improve";
      node: number;
      parent: number | null;
      side: Side;
    }
  | { type: "expand"; node: number; side: Side }
  | { type: "path"; node: number };

function chain(parents: Map<number, number>, node: number) {
  const path = [node];
  while (parents.has(node)) {
    node = parents.get(node)!;
    path.push(node);
  }
  return path;
}

type Emit = (event: SearchEvent) => void;

// Both sides measure steps. A whole layer is at the same distance from its root.
function twoWay(grid: Grid, start: number, goal: number, emit: Emit) {
  function init(root: number, side: Side) {
    const queue = new Queue<number>();
    queue.push(root);
    emit({ type: "discover", node: root, parent: null, side });
    return {
      queue,
      side,
      seen: new Set([root]),
      parents: new Map<number, number>(),
    };
  }
  const left = init(start, "start");
  if (start === goal) {
    emit({ type: "expand", node: start, side: "start" });
    return [start];
  }
  const right = init(goal, "goal");
  while (left.queue.size && right.queue.size) {
    for (const [a, b] of [
      [left, right],
      [right, left],
    ]) {
      for (let count = a.queue.size; count > 0; count--) {
        const node = a.queue.pop()!;
        emit({ type: "expand", node, side: a.side });
        for (const next of grid.neighbors(node)) {
          if (a.seen.has(next)) continue;
          a.parents.set(next, node);
          a.seen.add(next);
          emit({ type: "discover", node: next, parent: node, side: a.side });
          if (b.seen.has(next)) {
            return chain(left.parents, next)
              .reverse()
              .concat(chain(right.parents, next).slice(1));
          }
          a.queue.push(next);
        }
      }
    }
  }
  return [];
}

function oneWay(
  grid: Grid,
  start: number,
  goal: number,
  algorithm: Algorithm,
  emit: Emit,
) {
  const optimalCost = algorithm === "dijkstra" || algorithm === "astar";
  const frontier =
    algorithm === "bfs"
      ? new Queue<number>()
      : algorithm === "dfs"
        ? new Stack<number>()
        : new MinHeap<number>();
  const parent = new Map<number, number>();
  const distance = new Map([[start, 0]]);
  const closed = new Set<number>();
  frontier.push(start, 0);
  emit({ type: "discover", node: start, parent: null, side: "start" });
  while (frontier.size) {
    const node = frontier.pop()!;
    // A cheaper entry can leave an older copy in the heap.
    if (closed.has(node)) continue;
    closed.add(node);
    emit({ type: "expand", node, side: "start" });
    if (node === goal) return chain(parent, node).reverse();
    for (const next of grid.neighbors(node)) {
      if (closed.has(next)) continue;
      const cost = distance.get(node)! + grid.stepCost(node, next);
      const old = distance.get(next);
      if (old !== undefined && (!optimalCost || cost >= old)) continue;
      distance.set(next, cost);
      parent.set(next, node);
      const estimate =
        algorithm === "astar" || algorithm === "greedy"
          ? grid.heuristic(next, goal)
          : 0;
      frontier.push(next, algorithm === "greedy" ? estimate : cost + estimate);
      emit({
        type: old === undefined ? "discover" : "improve",
        node: next,
        parent: node,
        side: "start",
      });
    }
  }
  return [];
}

export function search(
  grid: Grid,
  start: number,
  goal: number,
  algorithm: Algorithm,
  onEvent?: Emit,
) {
  if (!grid.cost(start) || !grid.cost(goal))
    throw new Error("Invalid endpoint");
  if (!algorithms.includes(algorithm)) throw new Error("Unknown algorithm");
  const begin = performance.now();
  const order: number[] = [];
  const emit: Emit = (event) => {
    if (event.type === "expand") order.push(event.node);
    onEvent?.(event);
  };
  const path =
    algorithm === "bidirectional"
      ? twoWay(grid, start, goal, emit)
      : oneWay(grid, start, goal, algorithm, emit);
  let cost = 0;
  for (const [index, node] of path.entries()) {
    if (index) cost += grid.stepCost(path[index - 1], node);
    emit({ type: "path", node });
  }
  const found = path.length > 0;
  return {
    algorithm,
    found,
    path,
    order,
    pathLength: found ? path.length - 1 : null,
    pathCost: found ? cost : null,
    executionTimeMs: performance.now() - begin,
  };
}
