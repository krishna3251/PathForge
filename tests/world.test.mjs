import { test } from "node:test";
import assert from "node:assert/strict";
import { generateWorld, gridFromWorld, costs } from "../dist/world.js";
import { search } from "../dist/search.js";

test("terrain is reproducible through generation and JSON import", () => {
  const w = generateWorld();
  assert.deepEqual(generateWorld(33, 42), w);
  assert.notDeepEqual(generateWorld(33, 43).tiles, w.tiles);
  assert.deepEqual(
    gridFromWorld(JSON.parse(JSON.stringify(w))),
    gridFromWorld(w),
  );
  assert.deepEqual(
    new Set(w.tiles.map((t) => t.kind)),
    new Set(Object.keys(costs)),
  );
});
test("world sizes and seeds retain a reachable bridge route", () => {
  for (const size of [17, 24, 33, 64, 129])
    for (const seed of [0, 1, 42, 99, 4294967295]) {
      const w = generateWorld(size, seed);
      const g = gridFromWorld(w);
      const a = search(g, w.start, w.goal, "astar");
      assert.ok(a.found);
      assert.equal(a.pathCost, search(g, w.start, w.goal, "dijkstra").pathCost);
      assert.ok(a.path.some((i) => w.tiles[i].kind === "bridge"));
      assert.ok(a.path.every((i) => g.cost(i) > 0));
      assert.equal(
        a.pathCost,
        a.path.slice(1).reduce((sum, i) => sum + costs[w.tiles[i].kind], 0),
      );
    }
});
test("cheaper forests change the optimal route without changing the terrain", () => {
  const w = generateWorld();
  const route = (forest) =>
    search(gridFromWorld(w, { forest }), w.start, w.goal, "astar");
  assert.equal(route(5).pathCost, 62);
  assert.equal(route(1).pathCost, 41);
  assert.ok(route(1).pathLength < route(5).pathLength);
  assert.equal(route(0).found, true);
});
test("invalid dimensions, seeds, terrain and costs fail early", () => {
  const w = generateWorld();
  for (const args of [
    [16, 0],
    [130, 1],
    [25, -1],
    [25, 1.5],
    [25, 2 ** 32],
  ])
    assert.throws(() => generateWorld(...args));
  for (const patch of [
    { version: 2 },
    { tiles: [] },
    { start: -1 },
    { tiles: w.tiles.map((t) => ({ ...t, kind: "constructor" })) },
  ])
    assert.throws(() => gridFromWorld({ ...w, ...patch }));
  assert.throws(() => gridFromWorld(w, { forest: -1 }));
});
