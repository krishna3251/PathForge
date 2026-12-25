import test from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  create,
  dispatch,
  detect,
  gps,
  edge,
  links,
  incident,
  target,
  pose,
} from "../lab/navigation.mjs";
test("GPS avoids a closed road in either direction for all destination pairs", () => {
  for (const [a, adj] of links.entries())
    for (const b of adj)
      for (const from of links.keys())
        for (const to of links.keys()) {
          const closed = edge(a, b),
            path = gps(from, to, closed);
          assert.equal(path[0], from);
          assert.equal(path.at(-1), to);
          for (let i = 1; i < path.length; i++) {
            assert.ok(links[path[i - 1]].includes(path[i]));
            assert.notEqual(edge(path[i - 1], path[i]), closed);
          }
        }
});
test("road closure changes the selected trip and reopening restores it", () => {
  const s = create(),
    c = s.cars[0];
  assert.deepEqual(c.plan, [4, 5]);
  incident(s);
  assert.ok(c.plan.length > 2);
  assert.ok(s.reroutes);
  incident(s);
  assert.deepEqual(c.plan, [4, 5]);
  target(s, 8);
  assert.equal(c.plan.at(-1), 8);
});
test("oriented vehicle footprints detect contact", () => {
  const sim = create();
  assert.equal(detect(sim), null);
  sim.cars[1].s = sim.cars[0].s;
  assert.deepEqual(detect(sim), [0, 1]);
});
test("fleet overtakes, changes roads and delivers without making contact", () => {
  const sim = create();
  let roundabout = false,
    turn = false;
  for (let i = 0; i < 7200; i++) {
    advance(sim);
    assert.equal(detect(sim), null);
    for (const c of sim.cars) {
      if (c.curve && c.b === 4) roundabout = true;
      if (
        c.curve &&
        c.b !== 4 &&
        Math.abs(c.a - c.b) !== Math.abs(c.b - c.next)
      )
        turn = true;
      assert.ok(Number.isFinite(pose(c).yaw));
    }
  }
  assert.ok(sim.passes && roundabout && turn);
  assert.ok(sim.cars.every((c) => c.journeys > 0));
});
test("emergency overrides never admit vehicles during an active walk phase", () => {
  const sim = create();
  for (let i = 0; i < 7200; i++) {
    if (i % 1000 === 0) {
      incident(sim);
      dispatch(sim);
      sim.lights[1].request = true;
    }
    advance(sim);
    assert.equal(detect(sim), null);
    if (sim.lights[1].walk > 0) assert.equal(sim.lights[1].owner, null);
  }
  assert.ok(sim.priority > 0 && sim.walks > 0);
});
