import { test } from "node:test";
import assert from "node:assert/strict";
import { Lab } from "../dist/lab.js";
test("viewer replans around a closure while moving and reports actual charges", () => {
  const lab = new Lab();
  const initial = lab.compare();
  assert.equal(initial.length, 7);
  assert.ok(initial[0].order.length);
  lab.move(initial[0].path[1]);
  const blocked = initial[0].path[4];
  assert.equal(lab.toggle(lab.position), false);
  assert.equal(lab.toggle(blocked), true);
  const detour = lab.compare();
  assert.ok(detour.every((r) => !r.path.includes(blocked)));
  lab.apply("storm");
  const before = lab.spent;
  const r = lab.compare()[0];
  assert.ok(r.cost > detour[0].cost);
  r.path.slice(1).forEach((id) => lab.move(id));
  assert.equal(lab.arrived, true);
  assert.equal(lab.spent, before + r.cost);
});
test("both spans can close, then reopen without losing the courier", () => {
  const lab = new Lab();
  lab.compare();
  lab.world.tiles.forEach((t, i) => {
    if (t.kind === "bridge") lab.toggle(i);
  });
  assert.ok(lab.compare().every((r) => r.cost === null));
  lab.clear();
  assert.equal(lab.compare()[0].cost, 62);
});

import { pointerXY } from "../lab/picking.mjs";
test("phone taps use the canvas offset and invert the vertical axis once", () => {
  const rect = { left: 12, top: 52, width: 390, height: 506.5 };
  assert.deepEqual(pointerXY(207, 305.25, rect), [0, 0]);
  assert.deepEqual(pointerXY(12, 52, rect), [-1, 1]);
  assert.deepEqual(pointerXY(402, 558.5, rect), [1, -1]);
});

import { planner } from "../lab/planner.mjs";

test("worker preserves completed moves and replans the fleet under changing costs", () => {
  const solve = planner();
  const lab = new Lab();
  const agents = [
    { id: 332, goal: lab.world.goal },
    { id: 360, goal: lab.world.start },
  ];
  const request = {
    moves: [],
    blocks: [],
    weather: "clear",
    biome: "alpine",
    agents,
  };
  const start = solve({ ...request, reset: true });
  assert.equal(start.plans.length, 7);
  const moves = start.plans[0].path.slice(1, 4);
  moves.forEach((id) => lab.move(id));
  const block = start.plans[0].path.find(
    (id) => lab.world.tiles[id].kind === "bridge",
  );
  lab.toggle(block);
  for (const biome of ["desert", "tropical", "snow", "alpine"]) {
    lab.apply("storm", biome);
    const { plans, paths } = solve({
      ...request,
      moves: moves.splice(0),
      blocks: [block],
      weather: "storm",
      biome,
    });
    assert.equal(plans[0].path[0], lab.position);
    assert.equal(
      plans[0].cost,
      lab.compare().find((p) => p.key === "dijkstra").cost,
    );
    paths.forEach((path, i) => {
      assert.equal(path[0], agents[i].id);
      assert.equal(path.at(-1), agents[i].goal);
      assert.ok(!path.includes(block));
    });
  }
  assert.deepEqual(solve({ ...request, reset: true }), start);
});

test("closed bridges strand all three vehicles until a crossing reopens", () => {
  const solve = planner(),
    lab = new Lab();
  const req = {
    moves: [],
    weather: "clear",
    biome: "alpine",
    agents: [
      { id: 332, goal: lab.world.goal },
      { id: 360, goal: lab.world.start },
    ],
  };
  const blocks = lab.world.tiles.flatMap((t, i) =>
    t.kind === "bridge" ? [i] : [],
  );
  const closed = solve({ ...req, blocks });
  assert.ok(closed.plans.every((p) => p.cost === null));
  assert.deepEqual(closed.paths, [[], []]);
  assert.ok(solve({ ...req, blocks: [] }).paths.every((p) => p.length > 1));
});

test("snow raises cross-country costs without changing the cost already paid", () => {
  const lab = new Lab();
  lab.move(lab.compare()[0].path[1]);
  const spent = lab.spent;
  const clear = lab.compare();
  lab.apply("clear", "snow");
  const snow = lab.compare();
  const bfs = (plans) => plans.find((p) => p.key === "bfs");
  assert.deepEqual(bfs(clear).path, bfs(snow).path);
  assert.deepEqual([bfs(clear).cost, bfs(snow).cost], [76, 105]);
  assert.deepEqual([clear[0].cost, snow[0].cost], [61, 61]);
  assert.equal(lab.spent, spent);
});
