// SI units. The passing lane is 3.6 m away and each lane change lasts 1.65 s.
export const laneWidth = 3.6,
  laneTime = 1.65;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * t * (10 - 15 * t + 6 * t * t);
export const gap = (car, other) =>
  other.s - car.s - (car.length + other.length) / 2;
export const stoppingDistance = (v, deceleration = 3.3) =>
  (v * v) / (2 * deceleration);
function clearance(car, other) {
  return (car.length + other.length) / 2 + 2 + other.v * 0.65;
}
export function assessPass(car, front, traffic, allowed) {
  const space = gap(car, front),
    closing = car.v - front.v;
  const seconds =
    (front.s - car.s + clearance(car, front)) / Math.max(0.01, closing) +
    laneTime;
  const needed = car.v * seconds,
    room = 66 - car.s;
  let reason = "";
  if (!allowed) reason = "Passing is off";
  else if (car.type !== 0 || front.pass || front.shift > 0)
    reason = "Lane unavailable";
  else if (closing < 3 || car.v < 7 || front.v < 1)
    reason = "Too little speed advantage";
  else if (space < closing * 0.8 || space > 15) reason = "Unsafe starting gap";
  else if (
    traffic.some(
      (o) =>
        o !== front &&
        (o.shift > 0 ||
          o.pass ||
          o.s > car.s ||
          car.s - o.s < 10 + Math.max(0, o.v - car.v) * seconds),
    )
  )
    reason = "Passing lane or return blocked";
  else if (needed > room || seconds < 2 * laneTime)
    reason = "Too little room to return";
  return { space, closing, needed, room, reason, ok: !reason };
}
export function changeLane(sim, c, dt) {
  const o = c.pass,
    old = c.shift;
  if (c.stage === "out" && c.phase >= 1) c.stage = "alongside";
  if (c.stage === "alongside") {
    if (o.curve || o.b !== c.b) {
      c.stage = "return";
      c.aborted = true;
    } else if (c.s - o.s >= clearance(c, o)) c.stage = "return";
  }
  c.phase = clamp(
    c.phase + ((c.stage === "return" ? -1 : 1) * dt) / laneTime,
    0,
    1,
  );
  c.shift = laneWidth * smooth(c.phase);
  c.lateral = (c.shift - old) / dt;
  c.action =
    c.stage === "return"
      ? "Merging back"
      : c.stage === "out"
        ? "Moving out"
        : "Passing";
  if (c.stage === "return" && c.phase === 0) {
    if (!c.aborted) sim.passes++;
    c.pass = null;
    c.stage = "";
    c.lateral = 0;
  }
}
export function followSpeed(c, front, space, headway) {
  const free = Math.max(0, space - 1.8);
  return Math.max(
    0,
    Math.min(
      Math.sqrt(front.v ** 2 + 2 * c.brake * free),
      front.v + (free - headway * c.v) * 0.72,
    ),
  );
}
export function integrate(c, want, limit, dt) {
  const before = c.v;
  const command = clamp((want - before) * 2.6, -5.5, c.thrust);
  // Ramp normal acceleration, with a hard stopping constraint for short gaps.
  c.aLong += clamp(command - c.aLong, -7 * dt, 5 * dt);
  if (Number.isFinite(limit) && before > 0 && limit > 0) {
    const required = (before * before) / (2 * limit);
    if (required > c.brake * 0.75) c.aLong = Math.min(c.aLong, -required);
  }
  const ds = Math.min(
    Math.max(0, limit),
    Math.max(0, before + c.aLong * dt) * dt,
  );
  c.v = ds / dt;
  if (c.v < 0.001 && c.aLong < 0) c.aLong = 0;
  c.s += ds;
  c.spin += ds / 0.35;
  const lateral = (c.lateral - c.lastLat) / dt;
  c.lastLat = c.lateral;
  const lean = clamp(lateral + c.bend * c.v * c.v, -5, 5);
  c.pitch += (c.aLong * 0.009 - c.pitch) * (1 - Math.exp(-dt * 6));
  c.roll += (lean * 0.011 - c.roll) * (1 - Math.exp(-dt * 5));
  const seam = 0.022 * Math.exp(-((Math.sin((c.s * Math.PI) / 15) * 10) ** 2));
  c.spring += (140 * (seam - c.heave) - 16 * c.spring) * dt;
  c.heave += c.spring * dt;
}
