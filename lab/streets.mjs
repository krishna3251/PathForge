// Metres, seconds and radians. Four directed lanes around two stadium loops.
export const dt = 1 / 60;
const wrap = (s, n) => ((s % n) + n) % n;
export const junctions = [
  [-32, -32],
  [32, -32],
  [32, 32],
  [-32, 32],
];
export const kinds = [
  { name: "Car", length: 4.35, speed: 14, thrust: 2.5, brake: 3.3 },
  { name: "Truck", length: 7.4, speed: 11, thrust: 1.55, brake: 2.7 },
  { name: "Bus", length: 9, speed: 10, thrust: 1.3, brake: 2.4 },
];
export function lane(axis, r) {
  const length = 256 + 2 * Math.PI * r,
    sign = r > 32 ? -1 : 1;
  function point(s) {
    let u = wrap(sign * s, length),
      x,
      z,
      yaw;
    if (u < 128) {
      x = u - 64;
      z = -r;
      yaw = 0;
    } else if (u < 128 + Math.PI * r) {
      yaw = (u - 128) / r;
      x = 64 + r * Math.sin(yaw);
      z = -r * Math.cos(yaw);
    } else if (u < 256 + Math.PI * r) {
      x = 192 + Math.PI * r - u;
      z = r;
      yaw = Math.PI;
    } else {
      yaw = Math.PI + (u - 256 - Math.PI * r) / r;
      x = -64 + r * Math.sin(yaw);
      z = -r * Math.cos(yaw);
    }
    yaw += (axis * Math.PI) / 2 + (sign < 0 ? Math.PI : 0);
    return axis ? { x: -z, z: x, yaw } : { x, z, yaw };
  }
  const nodes = junctions.map(([x, z], id) => {
    const u = axis ? z : x,
      v = axis ? -x : z;
    return {
      id,
      s: wrap(sign * (v < 0 ? 64 + u : 192 + Math.PI * r - u), length),
    };
  });
  return { length, point, nodes, axis, r };
}
export const lanes = [lane(0, 30), lane(0, 34), lane(1, 30), lane(1, 34)];
export function distance(l, s, target) {
  return wrap(target - s + l.length / 2, l.length) - l.length / 2;
}
export function city(count = 32) {
  if (!Number.isInteger(count) || count < 4 || count > 64)
    throw RangeError("Expected 4–64 vehicles");
  const lights = junctions.map((_, i) => ({
    axis: i % 2,
    stage: "green",
    elapsed: 0,
    demand: [0, 0],
    queue: [0, 0],
    busy: false,
    passed: 0,
  }));
  const cars = [];
  for (let i = 0; i < count; i++) {
    const l = lanes[i % 4],
      type = i % 11 === 5 ? 2 : i % 7 === 3 ? 1 : 0;
    // Choose the largest remaining free interval. Keep crossings clear on reset.
    let best = -Infinity,
      s = 0;
    for (let d = 0; d < l.length; d += 1) {
      const clearance = Math.min(
        ...l.nodes.map((n) => Math.abs(distance(l, d, n.s)) - 7),
        ...cars
          .filter((c) => c.l === l)
          .map((c) => Math.abs(distance(l, d, c.s))),
      );
      if (clearance > best) {
        best = clearance;
        s = d;
      }
    }
    cars.push({
      l,
      type,
      ...kinds[type],
      s,
      v: 0,
      a: 0,
      heave: 0,
      vertical: 0,
      pitch: 0,
      roll: 0,
      spin: 0,
      travel: 0,
    });
  }
  for (const c of cars)
    c.leader = cars
      .filter((o) => o !== c && o.l === c.l)
      .sort(
        (a, b) => wrap(a.s - c.s, c.l.length) - wrap(b.s - c.s, c.l.length),
      )[0];
  return { cars, lights, time: 0, adaptive: true, delay: 0 };
}
export function tick(sim) {
  sim.time += dt;
  for (const light of sim.lights) {
    light.demand.fill(0);
    light.queue.fill(0);
    light.busy = false;
  }
  for (const c of sim.cars) {
    for (const n of c.l.nodes) {
      const d = distance(c.l, c.s, n.s),
        light = sim.lights[n.id];
      if (Math.abs(d) < 8 + c.length / 2) light.busy = true;
      if (d > 0 && d < 38) light.demand[c.l.axis]++;
      if (d > 0 && d < 45 && c.v < 2) light.queue[c.l.axis]++;
    }
  }
  for (const l of sim.lights) {
    l.elapsed += dt;
    const change = (stage) => {
      l.stage = stage;
      l.elapsed = 0;
    };
    if (l.stage === "green") {
      const opposing = 1 - l.axis;
      const yieldNow =
        l.demand[opposing] > 0 &&
        (!l.demand[l.axis] || l.queue[opposing] > l.demand[l.axis] + 1);
      if (
        sim.adaptive
          ? l.elapsed >= 18 || (yieldNow && l.elapsed >= 8)
          : l.elapsed >= 12
      )
        change("amber");
    } else if (l.stage === "amber" && l.elapsed >= 3) change("clear");
    else if (l.stage === "clear" && l.elapsed >= 1 && !l.busy) {
      l.axis = 1 - l.axis;
      change("green");
    }
  }
  // Compute commands from the same snapshot, then integrate together.
  for (const c of sim.cars) {
    const { l, v, leader } = c;
    let gap = leader
      ? wrap(leader.s - c.s, l.length) - (leader.length + c.length) / 2
      : Infinity;
    let ahead = leader?.v ?? 0;
    for (const n of l.nodes) {
      const light = sim.lights[n.id],
        stop = distance(l, c.s, n.s) - 8 - c.length / 2;
      if (stop < 0 || stop >= gap) continue;
      const go =
        light.axis === l.axis &&
        (light.stage === "green" ||
          (light.stage === "amber" && stop < (v * v) / (2 * c.brake) + 1));
      if (!go) {
        gap = stop;
        ahead = 0;
      }
    }
    const x = l.point(c.s + 13),
      curved = Math.abs(l.axis ? x.z : x.x) > 64;
    const target = Math.min(c.speed, curved ? Math.sqrt(2.15 * l.r) : Infinity);
    const desired =
      1.6 +
      Math.max(
        0,
        v * 1.15 + (v * (v - ahead)) / (2 * Math.sqrt(c.thrust * c.brake)),
      );
    const command =
      c.thrust * (1 - (v / target) ** 4 - (desired / Math.max(0.1, gap)) ** 2);
    c.a += Math.max(-9 * dt, Math.min(6 * dt, Math.max(-7, command) - c.a));
    c.limit = Math.max(0, gap - 0.45);
  }
  for (const c of sim.cars) {
    const old = c.s;
    c.v = Math.min(c.limit / dt, Math.max(0, c.v + c.a * dt));
    const ds = c.v * dt;
    c.s = wrap(old + ds, c.l.length);
    c.travel += ds;
    c.spin += ds / 0.35;
    for (const n of c.l.nodes)
      if (distance(c.l, old, n.s) > 0 && distance(c.l, old, n.s) <= ds)
        sim.lights[n.id].passed++;
    if (c.v < 0.5) sim.delay += dt;
    // Damped chassis response to repeating pavement seams and load transfer.
    const seam =
      Math.exp(-((Math.sin((c.s * Math.PI) / 19) * 14) ** 2)) * 0.035;
    c.vertical += (150 * (seam - c.heave) - 17 * c.vertical) * dt;
    c.heave += c.vertical * dt;
    c.pitch += (c.a * 0.009 - c.pitch) * dt * 6;
    const p = c.l.point(c.s);
    const turn =
      Math.abs(c.l.axis ? p.z : p.x) > 64 ? (c.l.r > 32 ? -1 : 1) : 0;
    c.roll += (((turn * c.v * c.v) / c.l.r) * 0.015 - c.roll) * dt * 5;
  }
}
