import test from "node:test";
import assert from "node:assert/strict";
import { city, lanes, junctions, tick, dt, distance } from "../lab/streets.mjs";
import { readFileSync } from "node:fs";
const { blocks } = JSON.parse(
  readFileSync(new URL("../lab/blocks.json", import.meta.url)),
);
test("Blender plots leave both boulevard surfaces clear", () => {
  assert.ok(blocks.length > 0);
  for (const [x, z, w, d] of blocks) {
    for (const [a, b] of [
      [x, z],
      [z, x],
    ]) {
      const center = Math.hypot(Math.max(0, Math.abs(a) - 64), b);
      assert.ok(Math.abs(center - 32) > 4.5 + Math.hypot(w, d) / 2);
    }
  }
});
test("every lane closes smoothly and passes all four junctions", () => {
  for (const l of lanes) {
    for (let s = 0; s < l.length; s += 0.25) {
      const a = l.point(s),
        b = l.point(s + 0.25);
      assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 0.25) < 0.00001);
    }
    for (const { id, s } of l.nodes) {
      const p = l.point(s),
        [x, z] = junctions[id];
      assert.ok(Math.abs(Math.hypot(x - p.x, z - p.z) - 2) < 1e-6);
    }
  }
});
for (const adaptive of [true, false])
  test(
    (adaptive ? "adaptive" : "fixed") +
      " signals clear intersections before releasing cross traffic",
    () => {
      for (const count of [4, 32, 64]) {
        const sim = city(count);
        sim.adaptive = adaptive;
        for (let i = 0; i < 120 / dt; i++) {
          const previous = sim.lights.map((l) => l.axis);
          tick(sim);
          for (const c of sim.cars) {
            assert.ok(
              c.v >= 0 && Number.isFinite(c.heave) && Math.abs(c.heave) < 0.1,
            );
            if (c.leader) {
              const gap =
                ((c.leader.s - c.s + c.l.length) % c.l.length) -
                (c.length + c.leader.length) / 2;
              assert.ok(gap > 0.44);
            }
            for (const j of c.l.nodes) {
              if (Math.abs(distance(c.l, c.s, j.s)) < 5 + c.length / 2) {
                assert.equal(sim.lights[j.id].axis, c.l.axis);
                assert.equal(previous[j.id], c.l.axis);
              }
            }
          }
        }
        assert.ok(sim.cars.every((c) => c.travel > 100));
        assert.ok(sim.lights.every((l) => l.passed > 0));
      }
    },
  );
test("equal starting conditions give reproducible, distinct signal experiments", () => {
  const run = (adaptive) => {
    const sim = city(32);
    sim.adaptive = adaptive;
    for (let i = 0; i < 60 / dt; i++) tick(sim);
    return [sim.delay, ...sim.lights.map((l) => l.passed)];
  };
  assert.deepEqual(run(true), run(true));
  assert.notDeepEqual(run(true), run(false));
  assert.throws(() => city(65));
});
