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
