import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Build one indexed-by-material rover template. Clones share geometry and materials.
export function rover(color) {
  const body = new T.Group(),
    parts = new Map();
  const paint = new T.MeshStandardMaterial({
    color,
    metalness: 0.24,
    roughness: 0.37,
  });
  const rubber = new T.MeshStandardMaterial({ color: 0x161e2b });
  const alloy = new T.MeshStandardMaterial({
    color: 0xc4d0d9,
    metalness: 0.42,
  });
  const glass = new T.MeshStandardMaterial({
    color: 0x162b43,
    roughness: 0.12,
  });
  const lamp = new T.MeshBasicMaterial({ color: 0xfff4c9 });
  const tail = new T.MeshBasicMaterial({ color: 0xff4030 });
  function box(mat, x, y, z, w, h, d, r = 0) {
    const geo = r
      ? new RoundedBoxGeometry(w, h, d, 2, r)
      : new T.BoxGeometry(w, h, d).toNonIndexed();
    geo.translate(x, y, z);
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat).push(geo);
  }
  box(rubber, 0, 0.19, 0, 0.64, 0.15, 1.04, 0.045);
  box(paint, 0, 0.31, 0, 0.68, 0.23, 1.02, 0.065);
  box(glass, 0, 0.48, 0.06, 0.61, 0.26, 0.63, 0.07);
  box(paint, 0, 0.627, 0.06, 0.62, 0.065, 0.61, 0.03);
  box(alloy, 0, 0.23, 0.538, 0.6, 0.055, 0.065);
  box(rubber, 0, 0.32, 0.511, 0.28, 0.08, 0.03);
  box(rubber, 0, 0.59, -0.12, 0.65, 0.03, 0.055);
  for (const s of [-1, 1]) {
    box(lamp, s * 0.235, 0.34, 0.51, 0.135, 0.069, 0.035);
    box(tail, s * 0.235, 0.34, -0.507, 0.127, 0.073, 0.024);
    box(alloy, s * 0.225, 0.68, 0.04, 0.033, 0.05, 0.44);
    box(paint, s * 0.305, 0.487, 0.01, 0.026, 0.235, 0.035);
    box(rubber, s * 0.365, 0.47, 0.235, 0.097, 0.05, 0.09);
  }
  for (const [mat, geos] of parts) {
    const mesh = new T.Mesh(mergeGeometries(geos), mat);
    body.add(mesh);
    geos.forEach((g) => g.dispose());
  }
  const wheels = [];
  const tire = new T.CylinderGeometry(0.159, 0.159, 0.134, 16).rotateZ(
    Math.PI / 2,
  );
  const hub = new T.CylinderGeometry(0.091, 0.091, 0.146, 8).rotateZ(
    Math.PI / 2,
  );
  for (const s of [-1, 1])
    for (const z of [-0.32, 0.32]) {
      const wheel = new T.Mesh(tire, rubber);
      wheel.position.set(s * 0.32, 0.159, z);
      wheel.add(new T.Mesh(hub, alloy));
      body.add(wheel);
      wheels.push(wheel);
    }
  const halo = new T.Mesh(
    new T.RingGeometry(0.65, 0.73, 40),
    new T.MeshBasicMaterial({
      color,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.89,
      depthWrite: false,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.095;
  body.add(halo);
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.56, 24),
    new T.MeshBasicMaterial({
      color: 0x08121a,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
  );
  shadow.scale.set(0.85, 1.25, 1);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.016;
  body.add(shadow);
  body.scale.setScalar(0.72);
  let ready = false;
  function drive(from, to, t, dt, previous, ahead) {
    // Cubic Hermite timing: start and stop with zero velocity, cruise on straights.
    const travel = to.clone().sub(from);
    const incoming = from.clone().sub(previous),
      outgoing = ahead.clone().sub(to);
    const start =
      incoming.lengthSq() === 0 ? 0 : incoming.dot(travel) > 0 ? 1 : 0.5;
    const end =
      outgoing.lengthSq() === 0 ? 0 : outgoing.dot(travel) > 0 ? 1 : 0.5;
    const u =
      t * t * (3 - 2 * t) +
      start * t * (1 - t) * (1 - t) -
      end * t * t * (1 - t);
    const look = travel.clone().lerp(outgoing, 0.45 * u * u);
    if (!travel.lengthSq()) look.setScalar(0);
    tail.color.set(
      !travel.lengthSq() || (end < 1 && t > 0.5) ? 0xff3526 : 0x811828,
    );

    const x = look.x,
      z = look.z;
    const target = Math.atan2(x, z);
    if (!ready) {
      body.rotation.y = target;
      ready = true;
    }
    if (x || z) {
      const delta = target - body.rotation.y;
      body.rotation.y +=
        Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-19 * dt));
    }
    const last = body.position.clone();
    body.position.lerpVectors(from, to, u);
    // Blend both sides of a right-angle turn into a short quadratic arc.
    // At a tile boundary both segments use the same position and tangent.
    const radius = 0.22;
    if (travel.lengthSq()) {
      if (
        u < radius &&
        incoming.lengthSq() &&
        incoming.x * travel.x + incoming.z * travel.z === 0
      )
        body.position.addScaledVector(
          travel.clone().sub(incoming),
          (radius - u) ** 2 / (4 * radius),
        );
      if (
        1 - u < radius &&
        outgoing.lengthSq() &&
        outgoing.x * travel.x + outgoing.z * travel.z === 0
      )
        body.position.addScaledVector(
          outgoing.clone().sub(travel),
          (radius - 1 + u) ** 2 / (4 * radius),
        );
    }
    body.position.y += 0.066;
    const distance = last.distanceTo(body.position);
    for (const wheel of wheels) wheel.rotation.x += distance / (0.159 * 0.72);
    const tilt = -Math.atan2(to.y - from.y, 1);
    body.rotation.order = "YXZ";
    body.rotation.x += (tilt - body.rotation.x) * (1 - Math.exp(-12 * dt));
  }
  return { body, drive };
}
