import { test } from "node:test";
import assert from "node:assert/strict";
import { Grid } from "../dist/grid.js";
import { maze } from "../dist/maze.js";
import { search, algorithms } from "../dist/search.js";
import { Queue, Stack } from "../dist/frontier.js";

test("queue and stack retain their ordering across many operations", () => {
  for (const f of [new Queue(), new Stack()]) {
    for (let i = 0; i < 4096; i++) f.push(i);
    for (let i = 0; i < 4096; i++)
      assert.equal(f.pop(), f instanceof Queue ? i : 4095 - i);
    assert.equal(f.pop(), undefined);
  }
});

test("a seed reproduces a connected maze with a single route between cells", () => {
  const shape = (g) => Array.from({ length: 441 }, (_, i) => g.cost(i));
  const g = maze(21, 42);
  assert.deepEqual(shape(g), shape(maze(21, 42)));
  assert.notDeepEqual(shape(g), shape(maze(21, 43)));
  const open = shape(g).flatMap((v, i) => (v ? [i] : []));
  const seen = new Set([0]);
  let edges = 0;
  for (const node of seen)
    for (const next of g.neighbors(node)) {
      edges++;
      seen.add(next);
    }
  assert.equal(open.length, 241);
  assert.equal(seen.size, open.length);
  assert.equal(edges / 2, seen.size - 1);
  assert.throws(() => maze(10, 1));
  assert.throws(() => maze(11, -1));
});

for (const algorithm of algorithms)
  test(
    algorithm + " emits replayable traces and handles boundary cases",
    () => {
      const grid = maze(11, 7);
      const events = [];
      const r = search(grid, 0, 120, algorithm, (e) => events.push(e));
      assert.deepEqual(
        events.filter((e) => e.type === "expand").map((e) => e.node),
        r.order,
      );
      assert.deepEqual(
        events.filter((e) => e.type === "path").map((e) => e.node),
        r.path,
      );
      assert.equal(r.found, true);
      assert.deepEqual(search(grid, 0, 0, algorithm).path, [0]);
      assert.equal(
        search(new Grid([[1, 0, 1]]), 0, 2, algorithm).pathCost,
        null,
      );
      assert.throws(() => search(grid, -1, 0, algorithm));
    },
  );

// Independent oracle: repeatedly relax edges on the raw matrix, without Grid or a heap.
function reference(cells, weighted) {
  const d = cells.map(() => Infinity);
  d[0] = 0;
  for (let pass = 0; pass < cells.length; pass++) {
    for (let i = 0; i < cells.length; i++) {
      if (!cells[i]) continue;
      for (let j = 0; j < cells.length; j++) {
        const adjacent =
          Math.abs((i % 4) - (j % 4)) + Math.abs((i >> 2) - (j >> 2)) === 1;
        if (adjacent) d[i] = Math.min(d[i], d[j] + (weighted ? cells[i] : 1));
      }
    }
  }
  return d.at(-1);
}

test("all 1,024 wall layouts on a weighted 4 by 3 grid agree with independent distances", () => {
  for (let mask = 0; mask < 1024; mask++) {
    const cells = Array.from({ length: 12 }, (_, i) =>
      i > 0 && i < 11 && mask & (1 << (i - 1)) ? 0 : 1 + ((mask + i * 5) % 9),
    );
    const g = new Grid([cells.slice(0, 4), cells.slice(4, 8), cells.slice(8)]);
    const steps = reference(cells, false),
      cost = reference(cells, true);
    for (const a of algorithms) {
      const r = search(g, 0, 11, a);
      assert.equal(r.found, Number.isFinite(steps));
      if (!r.found) {
        assert.deepEqual(r.path, []);
        continue;
      }
      assert.equal(r.path[0], 0);
      assert.equal(r.path.at(-1), 11);
      assert.equal(new Set(r.path).size, r.path.length);
      for (let i = 1; i < r.path.length; i++) {
        const x = r.path[i - 1],
          y = r.path[i];
        assert.ok(
          cells[y] &&
            Math.abs((x % 4) - (y % 4)) + Math.abs((x >> 2) - (y >> 2)) === 1,
        );
      }
      assert.equal(
        r.pathCost,
        r.path.slice(1).reduce((s, i) => s + cells[i], 0),
      );
      if (["bfs", "bidirectional"].includes(a))
        assert.equal(r.pathLength, steps);
      if (["astar", "dijkstra"].includes(a)) assert.equal(r.pathCost, cost);
    }
  }
});
