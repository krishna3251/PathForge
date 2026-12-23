import { test } from "node:test";
import assert from "node:assert/strict";
import { Grid } from "../dist/grid.js";
import { search } from "../dist/search.js";
import { MinHeap } from "../dist/heap.js";
test("heap returns minimum first", () => {
  const h = new MinHeap();
  for (const n of [5, 2, 9, 1]) h.push(n, n);
  assert.deepEqual(
    [h.pop(), h.pop(), h.pop(), h.pop(), h.pop()],
    [1, 2, 5, 9, undefined],
  );
});
for (const a of ["bfs", "dfs", "dijkstra", "astar"]) {
  test(a + " handles endpoints and walls", () => {
    const g = new Grid([
      [1, 0, 1],
      [1, 1, 1],
    ]);
    const r = search(g, 0, 2, a);
    assert.deepEqual(r.path, [0, 3, 4, 5, 2]);
    assert.equal(search(g, 0, 0, a).pathCost, 0);
    assert.equal(search(new Grid([[1, 0, 1]]), 0, 2, a).found, false);
    assert.throws(() => search(g, 1, 2, a));
  });
}
test("weighted detour", () => {
  const g = new Grid([
    [1, 9, 1],
    [1, 1, 1],
  ]);
  assert.equal(search(g, 0, 2, "bfs").pathCost, 10);
  for (const a of ["dijkstra", "astar"])
    assert.equal(search(g, 0, 2, a).pathCost, 4);
});
test("invalid grid", () => {
  assert.throws(() => new Grid([[1], [1, 2]]));
  assert.throws(() => new Grid([[-1]]));
});
