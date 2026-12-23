import { Grid } from "./grid.js";
import { MinHeap } from "./heap.js";

type Key = [number, number];
type Entry = { id: number; key: Key };
const less = ([a, b]: Key, [c, d]: Key) => a < c || (a === c && b < d);

// Backwards D* Lite on a fixed four-neighbor lattice. The goal stays fixed.
export class DStarLite {
  private g: Float64Array;
  private rhs: Float64Array;
  private open = new MinHeap<Entry, Key>(less);
  private active = new Map<number, Entry>();
  private km = 0;
  private here: number;
  constructor(
    private grid: Grid,
    start: number,
    readonly goal: number,
  ) {
    if (!grid.cost(start) || !grid.cost(goal)) throw Error("Invalid endpoints");
    this.here = start;
    this.g = new Float64Array(grid.width * grid.height).fill(Infinity);
    this.rhs = this.g.slice();
    this.update(goal);
  }
  get position() {
    return this.here;
  }
  private key(id: number): Key {
    const best = Math.min(this.g[id], this.rhs[id]);
    return [best + this.grid.heuristic(this.here, id) + this.km, best];
  }
  private enqueue(id: number) {
    const entry = { id, key: this.key(id) };
    this.active.set(id, entry);
    this.open.push(entry, entry.key);
  }
  // Recompute one-step lookahead using forward edge costs, even when searching backwards.
  private update(id: number) {
    let best = id === this.goal && this.grid.cost(id) ? 0 : Infinity;
    for (const next of this.grid.neighbors(id))
      best = Math.min(best, this.grid.stepCost(id, next) + this.g[next]);
    this.rhs[id] = best;
    this.active.delete(id);
    if (best !== this.g[id]) this.enqueue(id);
  }
  move(next: number) {
    if (!this.grid.neighbors(this.here).includes(next))
      throw Error("Illegal move");
    this.km += this.grid.heuristic(this.here, next);
    this.here = next;
  }
  // Compare outgoing edges to catch closures, reopenings and elevation changes.
  // Scan once per external change, never once per movement step.
  replace(next: Grid) {
    const prev = this.grid;
    if (
      prev.width !== next.width ||
      prev.height !== next.height ||
      !next.cost(this.here)
    )
      throw Error("Incompatible map");
    this.grid = next;
    for (let i = 0; i < this.g.length; i++) {
      if (
        prev.cost(i) !== next.cost(i) ||
        prev
          .neighbors(i)
          .some((j) => prev.stepCost(i, j) !== next.stepCost(i, j)) ||
        next.neighbors(i).length !== prev.neighbors(i).length
      )
        this.update(i);
    }
  }
  plan(onExpand?: (id: number) => void) {
    let expanded = 0;
    while (this.open.size) {
      const top = this.open.peek()!;
      const u = top.id;
      if (this.active.get(u) !== top) {
        this.open.pop();
        continue;
      }
      if (
        !less(top.key, this.key(this.here)) &&
        this.g[this.here] === this.rhs[this.here]
      )
        break;
      this.open.pop();
      this.active.delete(u);
      if (less(top.key, this.key(u))) {
        this.enqueue(u);
        continue;
      }
      expanded++;
      onExpand?.(u);
      if (this.g[u] > this.rhs[u]) this.g[u] = this.rhs[u];
      else {
        this.g[u] = Infinity;
        this.update(u);
      }
      for (const pred of this.grid.neighbors(u)) this.update(pred);
    }
    const cost = this.g[this.here];
    if (!Number.isFinite(cost))
      return { path: [] as number[], cost: null, expanded };
    const path = [this.here];
    let u = this.here;
    while (u !== this.goal) {
      const v = this.grid
        .neighbors(u)
        .find((v) => this.grid.stepCost(u, v) + this.g[v] === this.g[u]);
      if (v === undefined) throw Error("Inconsistent shortest path");
      path.push(v);
      u = v;
    }
    return { path, cost, expanded };
  }
}
