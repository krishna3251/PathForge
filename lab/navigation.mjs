import {
  assessPass,
  changeLane,
  followSpeed,
  gap,
  integrate,
} from "./driving.mjs";
import { MinHeap } from "../dist/heap.js";
import { kinds } from "./streets.mjs";
import { Vector3, CatmullRomCurve3 } from "three";
export const names = [
  "Museum",
  "Station",
  "Hospital",
  "University",
  "Circle",
  "Market",
  "Harbour",
  "Gardens",
  "Stadium",
];
export const nodes = names.map(
  (_, i) => new Vector3(((i % 3) - 1) * 84, 0, (Math.floor(i / 3) - 1) * 84),
);
export const links = nodes.map((a) =>
  nodes.flatMap((b, i) => (a.distanceTo(b) === 84 ? [i] : [])),
);
export const edge = (a, b) => Math.min(a, b) * 10 + Math.max(a, b);
export function gps(start, end, closed, load = () => 0) {
  const q = new MinHeap(),
    cost = new Map([[start, 0]]),
    parent = new Map();
  q.push(start, 0);
  while (q.size) {
    const u = q.pop();
    if (u === end) {
      const route = [end];
      while (route[0] !== start) route.unshift(parent.get(route[0]));
      return route;
    }
    for (const v of links[u]) {
      if (edge(u, v) === closed) continue;
      const g = cost.get(u) + 84 + load(u, v);
      if (g >= (cost.get(v) ?? Infinity)) continue;
      cost.set(v, g);
      parent.set(v, u);
      q.push(v, g + nodes[v].distanceTo(nodes[end]));
    }
  }
  return [];
}
const dir = (a, b) => nodes[b].clone().sub(nodes[a]).normalize();
const right = (d) => new Vector3(-d.z, 0, d.x);
export function road(a, b, s, shift = 0) {
  const d = dir(a, b);
  return nodes[a]
    .clone()
    .addScaledVector(d, s)
    .addScaledVector(right(d), 5.4 - shift);
}
function turn(a, b, c) {
  const p = road(a, b, 66),
    q = road(b, c, 18),
    u = dir(a, b),
    v = dir(b, c);
  const pts = [p, p.clone().addScaledVector(u, 4)];
  if (b === 4) {
    let t = Math.atan2(p.z, p.x),
      end = Math.atan2(q.z, q.x);
    if (end >= t) end -= Math.PI * 2;
    const n = Math.max(4, Math.ceil((t - end) * 5));
    for (let i = 1; i < n; i++) {
      const theta = t + ((end - t) * i) / n;
      pts.push(new Vector3(11 * Math.cos(theta), 0, 11 * Math.sin(theta)));
    }
  } else if (a === c) pts.push(nodes[b].clone().addScaledVector(u, 1));
  else if (!u.dot(v))
    pts.push(
      nodes[b]
        .clone()
        .addScaledVector(right(u), 5.4)
        .addScaledVector(right(v), 5.4)
        .addScaledVector(u, -3)
        .addScaledVector(v, 3),
    );
  pts.push(q.clone().addScaledVector(v, -4), q);
  return new CatmullRomCurve3(pts);
}
export function create() {
  const sim = {
    cars: [],
    allowPass: true,
    headway: 1.2,
    adaptive: false,
    rain: false,
    extensions: 0,
    truckSpeed: 2,
    time: 0,
    delivered: 0,
    passes: 0,
    reroutes: 0,
    priority: 0,
    closed: null,
    incident: false,
    walks: 0,
    lights: nodes.map((_, i) => ({
      owner: null,
      axis: i % 2,
      age: 0,
      walk: 0,
      request: false,
    })),
  };
  const starts = [
    [3, 4, 5],
    [3, 4, 8],
    [0, 1, 7],
    [1, 2, 6],
    [2, 5, 3],
    [5, 8, 1],
    [8, 7, 0],
    [7, 6, 2],
    [6, 3, 8],
    [4, 1, 6],
    [5, 4, 0],
    [7, 4, 2],
  ];
  starts.forEach(([a, b, goal], id) => {
    const type = id === 1 ? 1 : id === 6 ? 2 : 0;
    const c = {
      id,
      a,
      b,
      goal,
      type,
      ...kinds[type],
      s: id === 0 ? 18 : id === 1 ? 33 : 21 + id * 3,
      v: id === 0 ? 9.1 : id === 1 ? sim.truckSpeed : 5,
      aLong: 0,
      shift: 0,
      lateral: 0,
      lastLat: 0,
      spring: 0,
      bend: 0,
      action: "Cruising",
      spin: 0,
      roll: 0,
      pitch: 0,
      heave: 0,
      journeys: 0,
      // Repeatable driver preferences keep comparisons reproducible.
      pace: id < 2 ? 1 : 0.89 + ((id * 7) % 12) / 100,
      reaction: 0.34 + ((id * 5) % 9) * 0.04,
      startDelay: 0,
      plan: [],
      emergency: false,
    };
    sim.cars.push(c);
  });
  refresh(sim);
  return sim;
}
function replan(sim, c) {
  const origin = c.curve ? c.next : c.b;
  c.plan = gps(
    origin,
    c.goal,
    sim.closed,
    (a, b) =>
      sim.cars.filter((o) => o.a === a && o.b === b).length * 7 +
      (b === 4 ? 12 : 0),
  );
}
function refresh(sim) {
  for (const c of sim.cars) replan(sim, c);
}
export function target(sim, goal) {
  const c = sim.cars[0];
  c.goal = goal;
  replan(sim, c);
}
export function incident(sim) {
  if (sim.closed !== null) {
    sim.closed = null;
    sim.incident = false;
    refresh(sim);
    return;
  }
  const c = sim.cars[0];
  if (c.plan.length < 2) return;
  const [a, b] = c.plan;
  sim.closed = edge(a, b);
  sim.incident = true;
  sim.reroutes += sim.cars.filter((o) =>
    o.plan.some((v, i) => i && edge(o.plan[i - 1], v) === sim.closed),
  ).length;
  refresh(sim);
}
export function pose(c, s = c.s) {
  let p, q;
  if (c.curve) {
    const t = Math.min(1, s / c.len);
    p = c.curve.getPointAt(t);
    q = c.curve.getTangentAt(t);
  } else {
    p = road(c.a, c.b, s, c.shift);
    q = dir(c.a, c.b);
  }
  return {
    x: p.x,
    z: p.z,
    yaw: Math.atan2(q.z, q.x) - Math.atan2(c.lateral || 0, Math.max(1, c.v)),
  };
}
// Positive is the vehicle's right in road coordinates.
export function turnSignal(c) {
  if (c.pass) return c.stage === "out" ? -1 : c.stage === "return" ? 1 : 0;
  if (!c.curve && c.s < 45) return 0;
  const next = c.curve ? c.next : c.plan[1];
  if (next === undefined) return 0;
  if (c.b === 4) return c.curve && c.len - c.s < 13 ? 1 : 0;
  if (next === c.a) return -1;
  const a = nodes[c.a],
    b = nodes[c.b],
    d = nodes[next];
  return Math.sign((b.x - a.x) * (d.z - b.z) - (b.z - a.z) * (d.x - b.x));
}
export function advance(sim, dt = 1 / 60) {
  sim.time += dt;
  const { lights, cars } = sim;
  for (const [i, l] of lights.entries()) {
    l.age += dt;
    if (l.walk > 0) {
      l.walk = Math.max(0, l.walk - dt);
      continue;
    }
    if (l.owner || l.reserved) continue;
    if (l.amber > 0) {
      l.amber = Math.max(0, l.amber - dt);
      if (l.amber === 0) {
        l.axis = 1 - l.axis;
        l.age = 0;
      }
      continue;
    }
    if (l.request) {
      l.request = false;
      l.walk = 5;
      sim.walks++;
      continue;
    }
    const urgent = cars.find(
      (c) => c.emergency && !c.curve && c.b === i && c.s > 24,
    );
    if (i !== 4 && urgent) {
      const axis = nodes[urgent.a].x === nodes[i].x ? 1 : 0;
      if (l.axis !== axis) {
        l.amber = 1.4;
        sim.priority++;
      }
      l.age = 0;
    } else if (i !== 4 && sim.adaptive && l.age > 3) {
      // Shorten an empty phase or extend a busy green, with a hard time cap.
      const demand = [0, 0];
      for (const c of cars)
        if (!c.curve && c.b === i && c.s > 38)
          demand[Number(nodes[c.a].x === nodes[i].x)]++;
      const go = demand[l.axis],
        wait = demand[1 - l.axis];
      if (wait && (!go || l.age >= 9 || (l.age >= 6 && wait >= go))) {
        l.amber = 1.4;
        l.age = 0;
        l.extended = false;
      } else if (go && l.age >= 6 && !l.extended) {
        sim.extensions++;
        l.extended = true;
      }
    } else if (l.age > 6 && i !== 4) {
      l.amber = 1.4;
      l.age = 0;
    }
  }
  // Prefer the longest waiting approach after emergency priority.
  for (const c of cars)
    c.waitAge = !c.curve && c.s > 52 ? (c.waitAge || 0) + dt : 0;
  const ordered = [...cars].sort(
    (a, b) =>
      Number(b.emergency) - Number(a.emergency) || b.waitAge - a.waitAge,
  );
  for (const c of ordered) {
    const l = lights[c.b];
    let limit = Infinity,
      want = (c.emergency ? 16 : c.speed * c.pace) * (sim.rain ? 0.76 : 1);
    const braking = c.brake * (sim.rain ? 0.73 : 1);
    c.bend = 0;
    c.action = "Cruising";
    if (!c.curve) {
      const lane = cars.filter(
        (o) => o !== c && !o.curve && o.a === c.a && o.b === c.b,
      );
      const front = lane.filter((o) => o.s > c.s).sort((a, b) => a.s - b.s)[0];
      if (c.id === 1 && c.a === 3 && c.b === 4 && !c.journeys)
        want = sim.truckSpeed;
      if (front && !c.pass) {
        c.check = assessPass(c, front, lane, sim.allowPass && !sim.rain);
        if (c.check.ok) {
          c.pass = front;
          c.phase = 0;
          c.stage = "out";
          c.aborted = false;
        }
      }
      if (c.pass) {
        changeLane(sim, c, dt);
        want = 9.3;
      } else c.lateral = 0;
      if (front && !c.pass && Math.abs(front.shift - c.shift) < 2.6) {
        const space = gap(c, front);
        limit = Math.min(limit, space - 1.5);
        const follow = followSpeed(
          c,
          front,
          space,
          sim.headway + (sim.rain ? 0.85 : 0),
        );
        if (follow < want) {
          want = follow;
          c.action = "Following";
        }
      }
      if (lane.some((o) => o.pass === c)) want = Math.min(want, c.v);
      if (l.owner && l.owner.a === c.a)
        limit = Math.min(
          limit,
          66 - c.s - (l.owner.length + c.length) / 2 - 1.7,
        );
      const green =
        c.b === 4 ||
        (!l.amber && l.axis === Number(nodes[c.a].x === nodes[c.b].x));
      const clearExit = (next) =>
        next !== undefined &&
        !cars.some((o) => o.a === c.b && o.b === next && !o.curve && o.s < 32);
      const entry =
        green &&
        !l.owner &&
        !l.walk &&
        !l.request &&
        !l.reserved &&
        !c.pass &&
        !front;
      // Reserve the last 8 metres so the signal cannot switch during entry.
      if (entry && c.s > 58 && clearExit(c.plan[1])) l.reserved = c;
      let rolling = l.reserved === c;
      if (c.s >= (rolling ? 66 : 65.98) && (rolling || entry)) {
        if (c.b === c.goal) {
          sim.delivered++;
          c.journeys++;
          c.goal = (c.b + 3 + (c.id % 5)) % 9;
          c.emergency = false;
        }
        replan(sim, c);
        const next = c.plan[1];
        l.reserved = null;
        rolling = false;
        if (clearExit(next)) {
          l.owner = c;
          c.next = next;
          c.curve = turn(c.a, c.b, next);
          c.len = c.curve.getLength();
          c.s = Math.max(0, c.s - 66);
        }
      }
      if (!c.curve) {
        const remaining = 66 - c.s;
        if (!rolling) limit = Math.min(limit, remaining);
        const cap = Math.sqrt(
          Math.max(0, (rolling ? 4.5 ** 2 : 0) + 2 * braking * remaining),
        );
        if (cap < want && !c.pass)
          c.action =
            l.walk || l.request
              ? "Yielding to walkers"
              : l.owner
                ? "Waiting for traffic"
                : !green
                  ? "Signal ahead"
                  : "Slowing for a turn";
        want = Math.min(want, cap);
      }
    }
    if (c.curve) {
      const a = c.curve.getTangentAt(Math.max(0, (c.s - 0.75) / c.len)),
        b = c.curve.getTangentAt(Math.min(1, (c.s + 0.75) / c.len));
      c.bend = (a.x * b.z - a.z * b.x) / 1.5;
      want = Math.min(
        sim.rain ? 5 : 6.5,
        Math.sqrt((sim.rain ? 1.7 : 2.5) / Math.max(0.01, Math.abs(c.bend))),
      );
      c.action = c.b === 4 ? "In the roundabout" : "Crossing junction";
    }
    if (Number.isFinite(limit))
      want = Math.min(want, Math.sqrt(2 * braking * Math.max(0, limit)));
    if (c.v < 0.05 && want < 0.08) c.startDelay = c.reaction;
    else if (c.startDelay > 0 && c.v < 0.05) {
      c.startDelay = Math.max(0, c.startDelay - dt);
      c.action = "Preparing to move";
      want = 0;
    }
    integrate(c, want, limit, dt);
    if (c.curve && c.s >= c.len) {
      l.owner = null;
      c.a = c.b;
      c.b = c.next;
      c.curve = null;
      c.s = 18 + Math.max(0, c.s - c.len);
      replan(sim, c);
    }
  }
}

// Oriented footprint overlap, projected onto the local axes of both vehicles.
export function contact(a, b) {
  const p = pose(a),
    q = pose(b),
    dx = p.x - q.x,
    dz = p.z - q.z;
  if (dx * dx + dz * dz > 110) return false;
  for (const theta of [p.yaw, q.yaw]) {
    for (const angle of [theta, theta + Math.PI / 2]) {
      const radius = (c, yaw) =>
        (Math.abs(Math.cos(angle - yaw)) * c.length) / 2 +
        Math.abs(Math.sin(angle - yaw)) * (c.type ? 1.16 : 0.925);
      if (
        Math.abs(dx * Math.cos(angle) + dz * Math.sin(angle)) >=
        radius(a, p.yaw) + radius(b, q.yaw)
      )
        return false;
    }
  }
  return true;
}
export function detect(sim) {
  for (const [i, c] of sim.cars.entries())
    for (const other of sim.cars.slice(i + 1)) {
      if (contact(c, other)) return [c.id, other.id];
    }
  return null;
}
export function dispatch(sim) {
  const c = sim.cars[0];
  c.emergency = true;
  target(sim, 2);
}
