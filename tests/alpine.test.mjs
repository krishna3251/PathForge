import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Grid } from "../dist/grid.js";
import { algorithms, search } from "../dist/search.js";
import { alpineWorld, gridFromWorld } from "../dist/world.js";

test("a climb costs more than the reverse step and input arrays are copied", () => {
  const heights = [1, 3];
  const g = new Grid([[1, 1]], heights, 2);
  heights[0] = 3;
  assert.equal(g.stepCost(0, 1), 5);
  assert.equal(g.stepCost(1, 0), 1);
  for (const algorithm of algorithms)
    assert.equal(search(g, 0, 1, algorithm).pathCost, 5);
  assert.throws(() => new Grid([[1]], []));
  assert.throws(() => gridFromWorld(alpineWorld(33, 42, -1)));
});

test("terrain changes the best route while geometry stays fixed", () => {
  const route = (k) => {
    const w = alpineWorld(33, 2, k);
    return search(gridFromWorld(w), w.start, w.goal, "astar");
  };
  const low = route(2),
    high = route(6);
  assert.deepEqual([low.pathLength, low.pathCost], [34, 57]);
  assert.deepEqual([high.pathLength, high.pathCost], [62, 62]);
});

test("generated towns preserve reachable streets and keep buildings blocked", () => {
  for (const n of [17, 24, 33, 64, 129])
    for (const seed of [0, 2, 42, 99, 4294967295]) {
      const w = alpineWorld(n, seed);
      const grid = gridFromWorld(w);
      const buildings = w.tiles.flatMap((tile, i) =>
        tile.building ? [i] : [],
      );
      assert.ok(buildings.length && buildings.every((i) => !grid.cost(i)));
      const r = search(grid, w.start, w.goal, "astar");
      assert.ok(r.found);
      assert.equal(
        r.pathCost,
        search(grid, w.start, w.goal, "dijkstra").pathCost,
      );
      assert.ok(r.path.every((id) => !w.tiles[id].building));
    }
});

test("CLI preserves lots and charges on JSON round trip", () => {
  const cwd = mkdtempSync(join(tmpdir(), "pathforge-"));
  try {
    function run(...args) {
      execFileSync(
        process.execPath,
        [resolve("world.mjs"), "--alpine", ...args],
        { cwd },
      );
      return JSON.parse(readFileSync(join(cwd, "generated/world.json")));
    }
    const city = run("42", "33", "5", "2");
    assert.equal(city.tiles.filter((t) => t.building).length, 44);
    assert.deepEqual(run("generated/world.json"), city);
    const w = run("2", "33", "5", "2");
    assert.deepEqual(
      w.stepCosts,
      w.path
        .slice(1)
        .map(
          (id, i) =>
            w.tiles[id].cost +
            2 * Math.max(0, w.tiles[id].height - w.tiles[w.path[i]].height),
        ),
    );
    assert.equal(
      w.cost,
      w.stepCosts.reduce((a, b) => a + b, 0),
    );
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
