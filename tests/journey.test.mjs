import { test } from "node:test";
import assert from "node:assert/strict";
import { Grid } from "../dist/grid.js";
import { DStarLite } from "../dist/dstar.js";
import { search } from "../dist/search.js";
import { region, biomes, travelGrid } from "../dist/region.js";
import { mission } from "../dist/mission.js";

test("D* Lite stops on disconnection, waits and repairs after reopening", () => {
  const g = new Grid([[1, 1, 1, 1]]);
  const p = new DStarLite(g, 0, 3);
  assert.equal(p.plan().cost, 3);
  assert.equal(p.plan().expanded, 0);
  p.move(1);
  p.replace(new Grid([[1, 1, 0, 1]]));
  assert.deepEqual(p.plan().path, []);
  assert.throws(() => p.move(2));
  assert.throws(() => p.replace(new Grid([[1, 0, 1, 1]])));
  p.replace(g);
  assert.equal(p.plan().cost, 2);
  p.move(2);
  p.move(3);
  assert.deepEqual(p.plan().path, [3]);
});
test("D* Lite matches fresh Dijkstra as costs rise, fall and movement changes the start", () => {
  let seed = 43;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  }
  const cells = Array.from({ length: 10 }, () => Array(10).fill(1));
  const elevations = Array.from({ length: 100 }, () =>
    Math.floor(random() * 4),
  );
  let p = new DStarLite(new Grid(cells, elevations, 2), 0, 99);
  for (let i = 0; i < 300; i++) {
    const j = Math.floor(random() * 100);
    if (j !== 99 && j !== p.position)
      cells[Math.floor(j / 10)][j % 10] = Math.floor(random() * 6);
    elevations[j] = Math.floor(random() * 5);
    const g = new Grid(cells, elevations, 2);
    p.replace(g);
    const r = p.plan();
    assert.equal(r.cost, search(g, p.position, 99, "dijkstra").pathCost);
    if (r.path.length > 1 && i % 3 === 0) p.move(r.path[1]);
    if (p.position === 99 && g.neighbors(99).length) p.move(g.neighbors(99)[0]);
  }
});
test("city routes cross the open bridge in each biome", () => {
  for (const biome of biomes)
    for (const size of [17, 32, 41, 65])
      for (const seed of [0, 42, 4294967295]) {
        const w = region(size, seed, biome);
        const r = mission(w);
        assert.equal(r.trail.at(-1), w.goal);
        for (const [k, e] of r.events.entries()) {
          const g = travelGrid(w, e.weather, new Set(e.closed));
          const stop = r.events[k + 1]?.step ?? r.trail.length - 1;
          for (let i = e.step; i < stop; i++) {
            const from = r.trail[i],
              to = r.trail[i + 1];
            assert.ok(g.neighbors(from).includes(to));
            assert.equal(g.stepCost(from, to), r.charges[i]);
          }
        }
        assert.ok(r.events[1].closed.length > 0);
        assert.ok(
          r.events[1].path.every((id) => !r.events[1].closed.includes(id)),
        );
      }
});
test("closing both spans makes the goal unreachable", () => {
  const w = region();
  const p = new DStarLite(travelGrid(w, "clear"), w.start, w.goal);
  assert.equal(p.plan().cost, 42);
  p.replace(travelGrid(w, "storm", new Set(w.bridges.flat())));
  assert.equal(p.plan().cost, null);
  p.replace(travelGrid(w, "clear"));
  assert.equal(p.plan().cost, 42);
});
