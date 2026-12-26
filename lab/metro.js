import { waterfront } from "./river.js";
import * as T from "three";
import { nodes, links, edge } from "./navigation.mjs";
const asphalt = 0x354155;
export function metro(scene) {
  const solid = [],
    roads = [],
    awnings = [],
    warm = [],
    pools = [],
    lit = [],
    glass = [],
    leaves = [],
    signals = [],
    walkers = [];
  const cube = new T.BoxGeometry(),
    obj = new T.Object3D();
  const part = (x, y, z, w, h, d, c, rot = 0) => [x, y, z, w, h, d, c, rot];
  const box = (...args) => solid.push(part(...args));
  function draw(list, geometry = cube, basic = false) {
    const mesh = new T.InstancedMesh(
      geometry,
      basic
        ? new T.MeshBasicMaterial()
        : new T.MeshStandardMaterial({ roughness: 0.8 }),
      list.length,
    );
    list.forEach(([x, y, z, w, h, d, c, r], i) => {
      obj.position.set(x, y, z);
      obj.scale.set(w, h, d);
      obj.rotation.y = r;
      obj.updateMatrix();
      mesh.setMatrixAt(i, obj.matrix);
      mesh.setColorAt(i, new T.Color(c));
    });
    mesh.castShadow = mesh.receiveShadow = !basic;
    scene.add(mesh);
    return mesh;
  }
  let seed = 73;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  box(0, -2, 0, 234, 4, 234, 0x416453);
  const river = waterfront(scene, box, lit, part, rand);
  box(0, -5, 0, 232, 2, 232, 0x233249);
  const white = 0xe9dcc7;
  for (const a of [-84, 0, 84])
    for (const axis of [0, 1]) {
      const strip = (s, y, off, w, h, d, c, b = solid) =>
        b.push(
          part(
            axis ? a + off : s,
            y,
            axis ? s : a + off,
            w,
            h,
            d,
            c,
            axis ? Math.PI / 2 : 0,
          ),
        );
      strip(0, 0.031, 0, 190, 0.048, 15.6, asphalt, roads);
      for (const side of [-1, 1]) {
        for (let s = -94; s <= 94; s += 2) {
          if (
            nodes.some(
              (p) =>
                Math.abs((axis ? p.x : p.z) - a) < 1 &&
                Math.abs((axis ? p.z : p.x) - s) < (p === nodes[4] ? 17 : 11),
            )
          )
            continue;
          strip(s, 0.065, side * 0.14, 2.02, 0.016, 0.11, 0xffc769);
          strip(s, 0.07, side * 7.39, 2.02, 0.02, 0.14, white);
          strip(s, 0.15, side * 9, 2.01, 0.27, 2.5, 0xabb4bb);
          if (s % 6 === 0) strip(s, 0.077, side * 3.6, 2.7, 0.02, 0.13, white);
          if (
            Math.abs(s) % 20 === 10 &&
            !(a === 0 && !axis && side === 1 && s < 0)
          ) {
            // Leafy street verges and slatted benches.
            strip(s, 1.55, side * 10.9, 0.32, 3.1, 0.32, 0x634530);
            for (let n = -1; n < 2; n++)
              strip(
                s + n * 1.15,
                4.15 + rand() * 1.15,
                side * (10.9 + rand() * 0.8),
                1.45,
                1.45 + rand() * 0.7,
                1.5,
                [0x416c42, 0x608b4c, 0x507946][n + 1],
                leaves,
              );
            strip(s + 3, 0.46, side * 9.75, 1.95, 0.14, 0.54, 0xba764d);
            strip(s + 3, 0.8, side * 10, 1.95, 0.55, 0.13, 0x9a6548);
            for (const k of [-0.65, 0.65])
              strip(s + 3 + k, 0.22, side * 9.75, 0.13, 0.44, 0.48, 0x263442);
          }
          if (s % 4 === 0) {
            strip(s, 0.24, side * 10.8, 3.92, 0.44, 0.75, 0x345c43);
            strip(
              s,
              0.315,
              side * 8,
              1.94,
              0.09,
              0.36,
              s % 8 === 0 ? 0xe2d2b5 : 0x475564,
            );
          }
          if (s % 20 === 0) {
            strip(s, 0.112, side * 5.6, 5.8, 1, 4.45, 0xffcc82, pools);
            strip(s, 3.2, side * 8.5, 0.17, 6.4, 0.17, 0x242c38);
            strip(s, 6.4, side * 7.6, 0.16, 0.16, 2, 0x344455);
            strip(s, 6.28, side * 6.8, 0.55, 0.12, 1.3, 0xffde9b, lit);
          }
        }
      }
    }
  for (let i = 0; i < 9; i++) {
    const p = nodes[i];
    if (i === 4) continue;
    for (const j of links[i]) {
      const v = nodes[j].clone().sub(p).normalize(),
        d = new T.Vector3(-v.z, 0, v.x);
      const at = (s, t, y, w, h, l, c, list = solid) =>
        list.push(
          part(
            p.x + s * v.x + t * d.x,
            y,
            p.z + s * v.z + t * d.z,
            w,
            h,
            l,
            c,
            v.z ? Math.PI / 2 : 0,
          ),
        );
      for (let k = -7; k <= 7; k++) at(10, k, 0.087, 2.4, 0.024, 0.52, white);
      at(12, -3.65, 0.08, 0.35, 0.02, 7, white);
      at(12, -8.4, 2.65, 0.19, 5.3, 0.19, 0x233448);
      at(12, -6.7, 5.2, 0.18, 0.17, 3.6, 0x233448);
      at(12, -5, 4.95, 0.51, 1.03, 1.9, 0x151923);
      for (const r of [0, 1])
        signals.push({
          i,
          axis: +!!v.z,
          r,
          part: part(
            p.x + 12.33 * v.x - 5 * d.x,
            5.4 - r * 0.84,
            p.z + 12.33 * v.z - 5 * d.z,
            0.34,
            0.34,
            0.34,
            0xffffff,
          ),
        });
    }
  }
  const disc = (r, y, color) => {
    const mesh = new T.Mesh(
      new T.CylinderGeometry(r, r, 0.04, 72),
      new T.MeshStandardMaterial({ color }),
    );
    mesh.position.y = y;
    mesh.receiveShadow = true;
    scene.add(mesh);
  };
  disc(16, 0.05, asphalt);
  disc(7, 0.12, white);
  disc(6.5, 0.2, 0x347255);
  disc(4, 0.32, 0x46bdce);
  for (let i = 0; i < 64; i++) {
    const t = (i * Math.PI) / 32;
    if (i % 2 === 0)
      lit.push(
        part(
          7.4 * Math.sin(t),
          0.15,
          7.4 * Math.cos(t),
          0.48,
          0.055,
          0.13,
          0xffd491,
          t,
        ),
      );
    if (i % 8 === 0)
      lit.push(
        part(2 * Math.sin(t), 1.6, 2 * Math.cos(t), 0.22, 2.7, 0.22, 0x61ffe5),
      );
  }
  // One small texture per sign type, shared by the shop fronts.
  const signs = ["CAFE", "BOOKS", "MARKET", "BAKERY"].map((text, i) => {
    const surface = document.createElement("canvas");
    surface.width = 256;
    surface.height = 64;
    const ctx = surface.getContext("2d");
    ctx.fillStyle = ["#803c29", "#075b5c", "#8d3935", "#885923"][i];
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = "#f4d8ad";
    ctx.lineWidth = 3;
    ctx.strokeRect(5, 5, 246, 54);
    ctx.fillStyle = "#fff3d9";
    ctx.font = "bold 39px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(text, 128, 46);
    const map = new T.CanvasTexture(surface);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return { map, parts: [] };
  });
  for (const x of [-108, -62, -42, -22, 22, 42, 62, 108])
    for (const z of [-108, -62, -42, -22, 22, 42, 62, 108]) {
      const high = Math.abs(x) > 90 || Math.abs(z) > 90;
      if (!high && rand() < 0.45) {
        for (let j = 0; j < 7; j++) {
          const a = x + rand() * 15 - 7,
            b = z + rand() * 15 - 7;
          box(a, 1.6, b, 0.36, 3.2, 0.36, 0x644634);
          leaves.push(
            part(a, 4, b, 1.9, 2.9, 1.9, rand() > 0.4 ? 0x499568 : 0x92b459),
          );
        }
        continue;
      }
      const h = 3 * Math.floor(2 + rand() * (high ? 10 : 4)),
        w = 12 + rand() * 4;
      box(x, 0.16, z, 19, 0.32, 19, 0x91a1a8);
      box(
        x,
        h / 2,
        z,
        w,
        h,
        w,
        [0x667c90, 0xaa6a51, 0x416475, 0xc0ac91][Math.floor(rand() * 4)],
      );
      box(x, h + 0.16, z, w + 0.56, 0.32, w + 0.56, 0xb6c8c8);
      const trim = [0xc0764e, 0x137d85, 0xc64532, 0xd3a043][
        Math.floor(rand() * 4)
      ];
      for (let floor = 3; floor < h; floor += 3)
        box(x, floor, z, w + 0.25, 0.15, w + 0.25, 0xc6c2b9);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          box(
            x + a * w * 0.495,
            h * 0.5,
            z + b * w * 0.495,
            0.38,
            h,
            0.38,
            0xe0d6bb,
          );
          box(x + a * w * 0.48, h + 0.55, z, 0.17, 0.7, w, 0x878f98);
          box(x, h + 0.55, z + b * w * 0.48, w, 0.7, 0.17, 0x878f98);
        }
      const shop =
        signs[[0xc0764e, 0x137d85, 0xc64532, 0xd3a043].indexOf(trim)];
      for (const k of [-1, 1])
        for (const axis of [0, 1]) {
          const signOffset = k * (w / 2 + 1.43);
          shop.parts.push(
            part(
              x + (axis ? signOffset : 0),
              2.95,
              z + (axis ? 0 : signOffset),
              3.9,
              0.93,
              1,
              0xffffff,
              axis ? (k * Math.PI) / 2 : k > 0 ? 0 : Math.PI,
            ),
          );
          function front(r, y, off, b, t, d, c, list = solid) {
            const o = k * (w / 2 + off);
            list.push(
              part(
                x + (axis ? o : r),
                y,
                z + (axis ? r : o),
                b,
                t,
                d,
                c,
                axis ? Math.PI / 2 : 0,
              ),
            );
          }
          front(0, 1.38, 0.055, w - 0.8, 2.12, 0.17, 0x173b4c);
          for (let j = -3; j <= 3; j++)
            front(j * w * 0.14, 1.4, 0.16, 0.12, 2.1, 0.12, 0x947b61);
          front(0, 2.67, 0.68, w - 0.65, 0.2, 1.4, trim, awnings);
          for (let j = -5; j <= 5; j++)
            front(
              j * w * 0.081,
              2.57,
              1.35,
              w * 0.081,
              0.34,
              0.11,
              j % 2 ? trim : 0xffe8c2,
              awnings,
            );
          front(0, 2.34, 0.24, w - 0.94, 0.08, 0.11, 0xffc586, lit);
        }
      box(x + 2, h + 0.98, z, 5, 1.8, 4, 0x44566b);
      for (const k of [-1, 1])
        for (let y = 4.75; y < h; y += 3)
          for (let j = -2; j <= 2; j++) {
            const c =
              rand() < 0.29 ? 0xffcf8d : rand() < 0.16 ? 0x7ab8dd : 0x223449;
            (c === 0xffcf8d ? warm : glass).push(
              part(
                x + j * w * 0.186,
                y,
                z + k * (w / 2 + 0.03),
                w * 0.134,
                1.53,
                1,
                c,
                k === 1 ? 0 : Math.PI,
              ),
              part(
                x + k * (w / 2 + 0.03),
                y,
                z + j * w * 0.186,
                w * 0.134,
                1.53,
                1,
                c,
                (k * Math.PI) / 2,
              ),
            );
          }
    }
  for (const { map, parts } of signs)
    if (parts.length)
      draw(parts, new T.PlaneGeometry(), true).material.map = map;
  draw(solid);
  draw(awnings);
  const pavement = draw(roads);
  pavement.castShadow = false;
  // Tiled microtexture provides fine grain without downloading assets.
  const pixels = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    const v = 165 + 90 * rand();
    pixels.set([v, v, v, 255], i);
  }
  const texture = new T.DataTexture(pixels, 256, 256);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(11, 1);
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  pavement.material.map = texture;
  pavement.material.bumpMap = texture;
  pavement.material.bumpScale = 0.024;
  const glow = draw(
    pools,
    new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    true,
  );
  const spot = document.createElement("canvas");
  spot.width = spot.height = 64;
  const ctx = spot.getContext("2d"),
    g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#fff");
  g.addColorStop(1, "#fff0");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  Object.assign(glow.material, {
    map: new T.CanvasTexture(spot),
    depthWrite: false,
    transparent: true,
    opacity: 0.26,
    blending: T.AdditiveBlending,
  });

  draw(leaves, new T.IcosahedronGeometry(1, 1));
  const windows = draw(glass, new T.PlaneGeometry(), true);
  const interior = draw(warm, new T.PlaneGeometry());
  interior.material.emissive.set(0xffac52);
  interior.castShadow = false;
  const lamps = draw(lit, cube, true);
  const lights = draw(
    signals.map((s) => s.part),
    new T.SphereGeometry(1, 10, 8),
    true,
  );
  const barrier = new T.Group();
  for (let i = -3; i <= 3; i++) {
    const b = new T.Mesh(
      new T.BoxGeometry(1.96, 1.35, 0.54),
      new T.MeshBasicMaterial({ color: i % 2 ? 0xff543c : 0xffd49d }),
    );
    b.position.set(i * 2, 0.8, 0);
    barrier.add(b);
  }
  scene.add(barrier);
  for (let i = 0; i < 3; i++) {
    const g = new T.Group();
    for (const [x, y, h, w, color] of [
      [0, 1.65, 0.36, 0.34, 0xc99063],
      [0, 1, 0.91, 0.53, [0xff9164, 0x55d8ff, 0xffdf87][i]],
      [-0.14, 0.35, 0.7, 0.18, 0x232d47],
      [0.14, 0.35, 0.7, 0.18, 0x232d47],
    ]) {
      const m = new T.Mesh(
        new T.BoxGeometry(w, h, w),
        new T.MeshStandardMaterial({ color }),
      );
      m.position.set(x, y, 0);
      g.add(m);
    }
    scene.add(g);
    walkers.push(g);
  }
  return (sim, night) => {
    river(sim, night);
    glow.visible = night;
    windows.material.color.setScalar(night ? 0.37 : 0.74);
    interior.material.emissiveIntensity = night ? 1.8 : 0.05;
    interior.material.color.setScalar(night ? 0.06 : 0.35);
    lamps.material.color.setScalar(night ? 3.4 : 1);
    pavement.material.roughness = sim.rain ? 0.24 : 0.84;
    pavement.material.color.setScalar(sim.rain ? 0.68 : 1);
    lights.material.color.setScalar(2.3);
    signals.forEach(({ i, axis, r }, k) => {
      const l = sim.lights[i],
        go = !l.walk && l.axis === axis;
      lights.setColorAt(
        k,
        new T.Color(
          go === !!r
            ? go
              ? l.amber
                ? 0xffae24
                : 0x40ffb9
              : 0xff3827
            : 0x1e2637,
        ),
      );
    });
    lights.instanceColor.needsUpdate = true;
    barrier.visible = sim.closed !== null;
    if (barrier.visible) {
      const a = nodes[Math.floor(sim.closed / 10)],
        b = nodes[sim.closed % 10];
      barrier.position.copy(a).lerp(b, 0.5);
      barrier.rotation.y = a.x === b.x ? 0 : Math.PI / 2;
      barrier.visible = !sim.cars.some(
        (c) => edge(c.a, c.b) === sim.closed && !c.curve,
      );
    }
    const i = sim.lights.findIndex((l) => l.walk > 0);
    walkers.forEach((g, j) => {
      g.visible = i >= 0;
      if (i < 0) return;
      const a = nodes[i],
        d = nodes[links[i][0]].clone().sub(a).normalize(),
        k = sim.lights[i].walk * 3.6 - 9;
      g.position
        .copy(a)
        .addScaledVector(d, 9.32 + j * 0.65)
        .addScaledVector(new T.Vector3(-d.z, 0, d.x), k);
      g.position.y = 0.13 + 0.05 * Math.sin(sim.time * 10 + j);
      g.children[2].rotation.x = Math.sin(sim.time * 9 + j) * 0.43;
      g.children[3].rotation.x = -g.children[2].rotation.x;
    });
  };
}
