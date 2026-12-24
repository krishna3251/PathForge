import { test } from "node:test";
import assert from "node:assert/strict";
import { Grid } from "../dist/grid.js";
import { Lab } from "../dist/lab.js";
import { coordinate, patrolAt } from "../dist/traffic.js";
import { planner } from "../lab/planner.mjs";

const request = {
  agents: [
    { id: 332, goal: 821 },
    { id: 360, goal: 795 },
  ],
  moves: [],
  blocks: [],
  selected: "dstar",
  phase: 0,
  weather: "clear",
  biome: "alpine",
  goal: 822,
};
const at = (p, t) => p[Math.min(t, p.length - 1)];
function safe(grid, paths, phase) {
  assert.ok(paths);
  let last = [];
  for (let t = 0; t < Math.max(...paths.map((p) => p.length)); t++) {
    const ids = paths.map((p) => at(p, t));
    if (phase !== null) ids.push(patrolAt(phase + t));
    assert.equal(new Set(ids).size, ids.length);
    ids.forEach((v, i) => {
      assert.ok(grid.cost(v));
      if (t && last[i] !== v) {
        assert.ok(grid.neighbors(last[i]).includes(v));
        assert.ok(
          !last.includes(v),
          "never enter a tile while another car leaves",
        );
      }
    });
    last = ids;
  }
}

test("patrol forces the lead to wait without changing its selected route", () => {
  const { plans, schedule } = planner()(request);
  safe(new Lab().roadGrid, schedule, 0);
  const lead = schedule[0];
  assert.deepEqual(
    lead.filter((v, i) => lead[i - 1] !== v),
    plans[0].path,
  );
  assert.equal(lead.length, 66);
  assert.deepEqual(
    schedule.map((p) => p.at(-1)),
    [822, 821, 795],
  );
});
test("cooperative A* rejects head-on swaps and occupied parking spots", () => {
  const grid = new Grid([[1, 1]]);
  assert.equal(coordinate(grid, [0, 1], [{ id: 1, goal: 0 }], null), null);
  assert.equal(coordinate(grid, [0], [{ id: 1, goal: 0 }], null), null);
  assert.equal(coordinate(grid, [0], [{ id: 0, goal: 1 }], null), null);
});
test("cooperative A* uses a side road or waits at a crossing", () => {
  const grid = new Grid([
    [1, 1, 1],
    [1, 1, 1],
    [1, 1, 1],
  ]);
  const paths = coordinate(grid, [3, 4, 5], [{ id: 1, goal: 7 }], null);
  safe(grid, paths, null);
  assert.ok(paths[1].length > 3);
  assert.equal(paths[1].at(-1), 7);
});
test("a short lead trip leaves the rest of the fleet running", () => {
  const { schedule } = planner()({ ...request, goal: 332 });
  safe(new Lab().roadGrid, schedule, 0);
  assert.ok(schedule[0].length < schedule[1].length);
  assert.equal(schedule[0].at(-1), 332);
});
test("replanning preserves positions, paid moves, patrol phase and closures", () => {
  const solve = planner();
  const { schedule } = solve(request);
  const t = 8;
  const agents = request.agents.map((a, i) => ({
    ...a,
    id: at(schedule[i + 1], t),
  }));
  const lab = new Lab();
  const bridge = schedule[0].find(
    (id) => lab.world.tiles[id].kind === "bridge",
  );
  const moves = schedule[0].slice(1, t + 1);
  const result = solve({
    ...request,
    moves,
    agents,
    phase: t,
    blocks: [bridge],
    weather: "storm",
  });
  lab.toggle(bridge);
  safe(lab.roadGrid, result.schedule, t);
  assert.deepEqual(
    result.schedule.map((p) => p[0]),
    schedule.map((p) => p[t]),
  );
});
test("all seven search benchmarks report finite median times and preserve route costs", () => {
  const lab = new Lab();
  const before = lab.compare();
  const bench = lab.benchmark();
  assert.deepEqual(
    bench.map((p) => p.key),
    before.map((p) => p.key),
  );
  assert.ok(bench.every((p) => Number.isFinite(p.ms) && p.ms >= 0));
  assert.deepEqual(
    lab.compare().map((p) => p.cost),
    before.map((p) => p.cost),
  );
});
