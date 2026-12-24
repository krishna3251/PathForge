import { Grid } from "./grid.js";
import { MinHeap } from "./heap.js";

// One tick per tile. The maintenance vehicle pauses before changing direction.
export const crossing = [285, 318, 351, 384, 417, 417, 384, 351, 318, 285];
export const patrolAt = (tick: number) => crossing[tick % crossing.length];
export type Job = { id: number; goal: number };
type Node = { id: number; t: number; g: number; offset: number; parent?: Node };
const at = (path: number[], t: number) => path[Math.min(t, path.length - 1)];

// Reverse Dijkstra gives a lower bound for each time-expanded A* state.
// Reverse the edge, not its cost: uphill and downhill prices differ.
function bounds(grid: Grid, goal: number) {
  const dist = new Map([[goal, 0]]),
    queue = new MinHeap<number>();
  queue.push(goal, 0);
  while (queue.size) {
    const v = queue.pop()!;
    for (const u of grid.neighbors(v)) {
      const d = dist.get(v)! + grid.stepCost(u, v);
      if (d < (dist.get(u) ?? Infinity)) {
        dist.set(u, d);
        queue.push(u, d);
      }
    }
  }
  return dist;
}

export function coordinate(
  grid: Grid,
  lead: number[],
  jobs: Job[],
  phase: number | null,
) {
  if (!lead.length) return null;
  const paths: number[][] = [];
  const occupied = (id: number, t: number) =>
    (phase !== null && patrolAt(phase + t) === id) ||
    paths.some((p) => at(p, t) === id);
  function plan({ id, goal }: Job, route?: number[]) {
    if (occupied(id, 0) || !grid.cost(id) || !grid.cost(goal)) return [];
    if (phase !== null && crossing.includes(goal)) return [];
    const freeAfter = Math.max(
      -1,
      ...paths.map((p) => (p.at(-1) === goal ? Infinity : p.lastIndexOf(goal))),
    );
    if (freeAfter === Infinity) return [];
    const h = route ? null : bounds(grid, goal);
    if (h && !h.has(id)) return [];
    const horizon =
      Math.max(lead.length, h?.get(id) ?? 0, ...paths.map((p) => p.length)) +
      80;
    const queue = new MinHeap<Node>(),
      best = new Map<number, number>();
    const key = (n: Node) =>
      n.t * grid.width * grid.height + (route ? n.offset : n.id);
    const first = { id, t: 0, g: 0, offset: 0 };
    queue.push(first, 0);
    best.set(key(first), 0);
    while (queue.size && best.size < 120000) {
      const cur = queue.pop()!;
      if (cur.g !== best.get(key(cur))) continue;
      if (
        cur.id === goal &&
        cur.t > freeAfter &&
        (!route || cur.offset === route.length - 1)
      ) {
        const path: number[] = [];
        for (let n: Node | undefined = cur; n; n = n.parent) path.push(n.id);
        return path.reverse();
      }
      const t = cur.t + 1;
      if (t > horizon || occupied(cur.id, t)) continue;
      const next = route
        ? route.slice(cur.offset + 1, cur.offset + 2)
        : grid.neighbors(cur.id);
      for (const v of [...next, cur.id]) {
        // Keep a full tick of clearance, including opposing and turning traffic.
        if (occupied(v, t) || occupied(v, t - 1)) continue;
        const wait = v === cur.id;
        const offset = cur.offset + Number(!wait);
        const delay = !wait && t >= 2 && occupied(v, t - 2) ? 2 : 0;
        const g = cur.g + (wait ? 1 : grid.stepCost(cur.id, v)) + delay;
        const node = { id: v, t, g, offset, parent: cur },
          k = key(node);
        if (g >= (best.get(k) ?? Infinity)) continue;
        best.set(k, g);
        queue.push(node, g + (h ? h.get(v)! : route!.length - 1 - offset));
      }
    }
    return [];
  }
  const first = plan({ id: lead[0], goal: lead.at(-1)! }, lead);
  if (!first.length) return null;
  paths.push(first);
  for (const job of jobs) {
    const path = plan(job);
    if (!path.length) return null;
    paths.push(path);
  }
  return paths;
}
