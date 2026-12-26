import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assessPass,
  followSpeed,
  laneWidth,
  stoppingDistance,
} from "../lab/driving.mjs";
import { advance, create, detect, dispatch } from "../lab/navigation.mjs";
test("lesson one estimates the whole pass and rejects a fast truck or approaching rear vehicle", () => {
  const {
    cars: [suv, truck],
  } = create();
  const check = assessPass(suv, truck, [truck], true);
  assert.equal(check.room, 48);
  assert.equal(check.needed.toFixed(1), "46.0");
  assert.equal(check.ok, true);
  assert.equal(assessPass(suv, truck, [truck], false).ok, false);
  assert.equal(assessPass(suv, { ...truck, v: 6 }, [], true).ok, false);
  assert.equal(
    assessPass(suv, truck, [truck, { s: 7, v: 14 }], true).ok,
    false,
  );
  assert.equal(
    assessPass({ ...suv, s: 31 }, { ...truck, s: 46 }, [], true).ok,
    false,
  );
});
test("passing clears the truck before merging and changes lanes continuously", () => {
  const s = create(),
    [c, t] = s.cars;
  const stages = new Set();
  for (let i = 0; i < 318; i++) {
    const shift = c.shift;
    advance(s);
    stages.add(c.stage);
    assert.ok(Math.abs(c.shift - shift) < 0.075);
    assert.ok(c.shift >= 0 && c.shift <= laneWidth + 1e-9);
    assert.ok(Math.abs(c.heave) < 0.1);
    if (c.stage === "return")
      assert.ok(c.s - t.s > (c.length + t.length) / 2 + 2);
    assert.equal(detect(s), null);
  }
  assert.ok(
    stages.has("out") && stages.has("alongside") && stages.has("return"),
  );
  assert.equal(c.shift, 0);
  assert.equal(s.passes, 1);
});
test("a faster truck causes following and more headway reduces target speed", () => {
  const s = create(),
    [c, t] = s.cars;
  s.truckSpeed = t.v = 6;
  assert.equal(stoppingDistance(20), 4 * stoppingDistance(10));
  assert.ok(followSpeed(c, t, 10, 2) < followSpeed(c, t, 10, 1));
  for (let i = 0; i < 318; i++) {
    advance(s);
    assert.equal(c.shift, 0);
    assert.equal(detect(s), null);
  }
  assert.equal(s.passes, 0);
});
test("amber separates perpendicular greens and protects an active crossing", () => {
  const s = create(),
    l = s.lights[5];
  l.age = 6;
  advance(s);
  assert.ok(l.amber > 0);
  const old = l.axis;
  for (let i = 0; i < 70; i++) {
    advance(s);
    assert.equal(l.axis, old);
    assert.equal(l.owner, null);
  }
  const p = create();
  p.lights[5].request = true;
  dispatch(p);
  for (let i = 0; i < 300; i++) {
    advance(p);
    assert.equal(p.lights[5].owner, null);
    assert.ok(p.lights[5].walk > 0);
  }
  assert.equal(p.walks, 1);
});
