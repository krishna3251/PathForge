import * as T from "three";
import map from "./blocks.json";
import { lane, junctions } from "./streets.mjs";

export function district(scene) {
  const panes = [],
    boxes = [],
    details = [],
    trees = [],
    lamps = [],
    signals = [];
  const cube = new T.BoxGeometry(),
    mat = new T.MeshStandardMaterial({ roughness: 0.85 });
  const block = (x, y, z, w, h, d, color, angle = 0) => [
    x,
    y,
    z,
    w,
    h,
    d,
    color,
    angle,
  ];
  const box = (...args) => boxes.push(block(...args));
  const trim = (...args) => details.push(block(...args));
  const temp = new T.Object3D();
  function batch(data, geometry = cube, material = mat) {
    const mesh = new T.InstancedMesh(geometry, material, data.length);
    data.forEach(([x, y, z, w, h, d, color, a], i) => {
      temp.position.set(x, y, z);
      temp.rotation.y = -a;
      temp.scale.set(w, h, d);
      temp.updateMatrix();
      mesh.setMatrixAt(i, temp.matrix);
      mesh.setColorAt(i, new T.Color(color));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  box(0, -1.5, 0, 254, 3, 254, 0x759970);
  box(0, -4, 0, 252, 2, 252, 0x344451);
  const concrete = 0xbfc1b6,
    ink = 0x273847;
  for (const [x, z, w, d, h, style] of map.blocks) {
    box(x, 0.09, z, 15, 0.18, 15, concrete);
    box(x, h / 2, z, w, h, d, "#" + map.palette[style]);
    box(x, h + 0.2, z, w + 0.5, 0.4, d + 0.5, 0xd7d5c4);
    box(x + 1, h + 1, z, w * 0.36, 1.6, d * 0.42, 0x657482);
    trim(x - 2, h + 0.53, z - 2, 3, 0.25, 2, 0x355268);
    for (let y = 1.7; y < h; y += 3) {
      for (const k of [-1, 1]) {
        for (let j = -1; j <= 1; j++) {
          const glass =
            (x + z + j + y * 10) % 7 === 0
              ? 0xffdc98
              : style % 2
                ? 0x253e51
                : 0x88b4c5;
          panes.push(
            block(
              x + j * w * 0.29,
              y,
              z + k * (d / 2 + 0.04),
              w * 0.235,
              1.65,
              1,
              glass,
              k === 1 ? 0 : Math.PI,
            ),
          );
          panes.push(
            block(
              x + k * (w / 2 + 0.04),
              y,
              z + j * d * 0.29,
              d * 0.235,
              1.65,
              1,
              glass,
              (-k * Math.PI) / 2,
            ),
          );
        }
      }
    }
    for (const k of [-1, 1]) {
      box(x, 3, z + k * (d / 2 + 0.3), w * 0.85, 0.23, 0.8, 0xede6c9);
      box(x + k * (w / 2 + 0.3), 3, z, 0.8, 0.23, d * 0.85, 0xede6c9);
    }
  }
  // Sample both street edges at the same arc distances as the vehicles.
  const nearJunction = (x, z, r) =>
    junctions.some(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - z)) < r);
  for (const axis of [0, 1]) {
    const mid = lane(axis, 32);
    const n = Math.ceil(mid.length / 1.45);
    for (let i = 0; i < n; i++) {
      const { x, z, yaw } = mid.point((i * mid.length) / n);
      const across = (offset, y, length, width, color, list = boxes) =>
        list.push(
          block(
            x - offset * Math.sin(yaw),
            y,
            z + offset * Math.cos(yaw),
            length,
            0.038,
            width,
            color,
            yaw,
          ),
        );
      const length = mid.length / n;
      across(0, 0.04, length * 1.17, 8.9, 0x414954);
      if (nearJunction(x, z, 5.5)) continue;
      for (const k of [-1, 1]) {
        across(4.18 * k, 0.074, length * 1.15, 0.12, 0xececdc);
        across(5.42 * k, 0.095, length * 1.24, 1.95, concrete);
        across(4.54 * k, 0.16, length * 1.2, 0.19, 0xe9e6d7);
      }
      if (i % 3 !== 0) across(0, 0.079, length * 1.06, 0.16, 0xffcc61);
      if (i % 12 === 0 && !nearJunction(x, z, 10)) {
        const k = i % 24 ? -1 : 1,
          px = x - 5 * k * Math.sin(yaw),
          pz = z + 5 * k * Math.cos(yaw);
        box(px, 3.1, pz, 0.13, 6.2, 0.13, ink);
        across(4.2 * k, 6.17, 0.16, 1.9, ink);
        across(3.5 * k, 6.09, 0.52, 1.15, 0xffe8ad, lamps);
      }
      if (i % 6 === 2 && !nearJunction(x, z, 15)) {
        for (const k of [-1, 1]) {
          const px = x - 7.65 * k * Math.sin(yaw),
            pz = z + 7.65 * k * Math.cos(yaw);
          if (
            map.blocks.some(
              ([a, b, w, d]) =>
                Math.abs(a - px) < w / 2 + 1 && Math.abs(b - pz) < d / 2 + 1,
            )
          )
            continue;
          box(px, 1.25, pz, 0.29, 2.5, 0.29, 0x705238);
          trees.push(
            block(
              px,
              3.35,
              pz,
              1.48,
              1.9 + (i % 4) * 0.23,
              1.45,
              [0x27705a, 0x539249, 0x9faf4d, 0xd7923f][((i / 6) | 0) % 4],
              i,
            ),
          );
        }
      }
    }
  }
  for (const [i, [x, z]] of junctions.entries()) {
    box(x, 0.052, z, 8.9, 0.04, 8.9, 0x414954);
    for (const axis of [0, 1])
      for (const k of [-1, 1]) {
        const local = (a, b) =>
          axis ? [x - b * k, z + a * k] : [x + a * k, z + b * k];
        function part(a, b, y, w, d, h, c) {
          const [px, pz] = local(a, b);
          box(px, y, pz, w, h, d, c, (axis * Math.PI) / 2);
        }
        for (let j = -4; j <= 4; j++)
          part(-6, j * 0.89, 0.099, 1.65, 0.45, 0.035, 0xe9e6d7);
        part(-8, 2.1, 0.098, 0.25, 4, 0.04, 0xffffff);
        part(-7.7, 4.95, 2.7, 0.19, 0.19, 5.4, ink);
        part(-7.7, 3.6, 5.3, 0.18, 3, 0.18, ink);
        part(-7.7, 2.25, 5.13, 0.48, 0.9, 1.96, 0x18242d);
        const [px, pz] = local(-8.01, 2.25);
        for (let j = 0; j < 3; j++)
          signals.push({
            i,
            axis,
            j,
            shape: block(px, 5.74 - j * 0.6, pz, 0.25, 0.25, 0.25, 0xffffff),
          });
      }
  }
  // Public square with a fountain, paving, seats, trees and bollards.
  box(0, 0.09, 0, 15, 0.18, 15, concrete);
  box(0, 0.35, 0, 8, 0.6, 8, 0xe7d4b8);
  box(0, 0.66, 0, 7.3, 0.08, 7.3, 0x39aab9);
  for (const k of [-1, 1])
    for (const j of [-1, 1]) {
      box(k * 6, 1.1, j * 6, 0.38, 2.2, 0.38, 0x674935);
      trees.push(block(k * 6, 3, j * 6, 1.9, 2.4, 1.9, 0x559755));
      box(k * 2, 0.55, j * 5.6, 2.6, 0.58, 0.65, 0x915b36);
    }
  batch(boxes);
  batch(trees, new T.IcosahedronGeometry(1, 1));
  const near = batch(details);
  const windows = batch(panes, new T.PlaneGeometry(1, 1));
  windows.castShadow = false;
  const bulbs = batch(
    signals.map((s) => s.shape),
    new T.SphereGeometry(1, 10, 8),
    new T.MeshBasicMaterial(),
  );
  const strips = batch(lamps, cube, new T.MeshBasicMaterial());
  const color = new T.Color();
  return (lights, camera, dusk) => {
    near.visible = windows.visible = camera.position.y < 205;
    strips.material.color.setScalar(dusk ? 2 : 1);
    signals.forEach(({ i, axis, j }, idx) => {
      const l = lights[i],
        state =
          l.axis !== axis || l.stage === "clear"
            ? 0
            : l.stage === "amber"
              ? 1
              : 2;
      bulbs.setColorAt(
        idx,
        color.set(j === state ? [0xff302b, 0xffbc29, 0x36ffc1][j] : 0x25313b),
      );
    });
    bulbs.instanceColor.needsUpdate = true;
  };
}
