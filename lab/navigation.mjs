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
      s: id === 0 ? 19 : id === 1 ? 32 : 21 + id * 3,
      v: id === 0 ? 10 : id === 1 ? 3 : 5,
      aLong: 0,
      shift: 0,
      spin: 0,
      roll: 0,
      pitch: 0,
      heave: 0,
      journeys: 0,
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
    (a, b) => sim.cars.filter((o) => o.a === a && o.b === b).length * 7,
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
export function advance(sim, dt = 1 / 60) {
  sim.time += dt;
  const { lights, cars } = sim;
  for (const [i, l] of lights.entries()) {
    l.age += dt;
    if (l.walk > 0) {
      l.walk = Math.max(0, l.walk - dt);
      continue;
    }
    if (l.owner) continue;
    if (l.request) {
      l.request = false;
      l.walk = 5;
      sim.walks++;
      continue;
    }
    const urgent = cars.find(
      (c) => c.emergency && !c.curve && c.b === i && c.s > 35,
    );
    if (i !== 4 && urgent) {
      const axis = nodes[urgent.a].x === nodes[i].x ? 1 : 0;
      if (l.axis !== axis) {
        l.axis = axis;
        sim.priority++;
      }
      l.age = 0;
    } else if (l.age > 6) {
      l.axis = 1 - l.axis;
      l.age = 0;
    }
  }
  for (const c of cars) {
    const l = lights[c.b];
    let limit = Infinity,
      want = c.curve ? 6 : c.emergency ? 16 : c.speed;
    if (!c.curve) {
      if (l.owner && l.owner.a === c.a)
        limit = Math.min(
          limit,
          66 - c.s - (l.owner.length + c.length) / 2 - 1.7,
        );
      const lane = cars.filter(
        (o) => o !== c && !o.curve && o.a === c.a && o.b === c.b,
      );
      const front = lane.filter((o) => o.s > c.s).sort((a, b) => a.s - b.s)[0];
      if (
        !c.pass &&
        front &&
        lane.length === 1 &&
        c.s < 25 &&
        front.s - c.s < 16 &&
        c.v > front.v + 3 &&
        front.v < 6
      ) {
        c.pass = front;
        c.passStage = 1;
      }
      if (c.pass) {
        if (
          c.pass.curve ||
          c.pass.b !== c.b ||
          c.s - c.pass.s > (c.length + c.pass.length) / 2 + 2
        )
          c.passStage = 2;
        const old = c.shift;
        c.blend = Math.max(
          0,
          Math.min(
            1,
            (c.blend || 0) + (c.passStage === 1 ? 1 : -1) * dt * 0.85,
          ),
        );
        c.shift = 3.6 * c.blend * c.blend * (3 - 2 * c.blend);
        c.lateral = (c.shift - old) / dt;
        if (c.passStage === 2 && c.shift === 0) {
          c.pass = null;
          sim.passes++;
        }
      } else c.lateral = 0;
      if (c.id === 1 && sim.time < 6) want = 3;
      if (front && Math.abs(front.shift - c.shift) < 2.7)
        limit = Math.min(
          limit,
          front.s - c.s - (front.length + c.length) / 2 - 1.7,
        );
      if (
        c.s >= 65.98 &&
        !c.pass &&
        !l.owner &&
        !l.walk &&
        !l.request &&
        (c.b === 4 || l.axis === Number(nodes[c.a].x === nodes[c.b].x))
      ) {
        if (c.b === c.goal) {
          sim.delivered++;
          c.journeys++;
          c.goal = (c.b + 3 + (c.id % 5)) % 9;
          if (c.emergency) c.emergency = false;
        }
        replan(sim, c);
        const next = c.plan[1];
        if (
          next !== undefined &&
          !cars.some((o) => o.a === c.b && o.b === next && !o.curve && o.s < 32)
        ) {
          l.owner = c;
          c.next = next;
          c.curve = turn(c.a, c.b, next);
          c.len = c.curve.getLength();
          c.s = 0;
        }
      }
      if (!c.curve) limit = Math.min(limit, 66 - c.s);
    }
    if (c.curve) want = 6;
    want = Math.min(want, Math.sqrt(Math.max(0, 7 * limit)));
    c.aLong = Math.max(-4, Math.min(c.thrust, (want - c.v) * 3));
    const ds = Math.min(
      Math.max(0, limit),
      Math.max(0, c.v + c.aLong * dt) * dt,
    );
    c.v = ds / dt;
    c.s += ds;
    c.spin += ds / 0.35;
    c.pitch += (c.aLong * 0.008 - c.pitch) * dt * 6;
    c.roll += ((c.lateral || 0) * 0.016 - c.roll) * dt * 5;
    if (c.curve && c.s >= c.len) {
      l.owner = null;
      c.a = c.b;
      c.b = c.next;
      c.curve = null;
      c.s = 18;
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
