import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { kinds } from "./streets.mjs";

const paints = [0xff644d, 0x2f8cff, 0xffb938, 0xe5eef2, 0x258c8d, 0x8d63b2];
export function motors(scene) {
  const rubber = 0x1b212a,
    glass = 0x173346,
    white = 0xe7ebe5;
  function pool(geometry, count = 64, basic = false) {
    const mesh = new T.InstancedMesh(
      geometry,
      basic
        ? new T.MeshBasicMaterial()
        : new T.MeshStandardMaterial({
            vertexColors: !!geometry.attributes.color,
            roughness: 0.52,
          }),
      count,
    );
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    scene.add(mesh);
    return mesh;
  }
  function template(type, far) {
    const pieces = [],
      length = kinds[type].length,
      w = type === 0 ? 1.85 : 2.32;
    function panel(x, y, z, a, b, d, c, r = 0.06) {
      const g = new RoundedBoxGeometry(a, b, d, 1, r).translate(x, y, z);
      const colors = new Float32Array(g.attributes.position.count * 3),
        color = new T.Color(c);
      for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
      g.setAttribute("color", new T.BufferAttribute(colors, 3));
      pieces.push(g);
    }
    panel(0, 0.68, 0, length, 0.73, w, 0xffffff, 0.14);
    if (type === 0) {
      panel(-0.24, 1.18, 0, 2.52, 0.76, 1.73, glass, 0.25);
      panel(-0.23, 1.53, 0, 2.02, 0.14, 1.55, 0xffffff);
      if (!far) panel(-0.25, 1.2, 0, 0.1, 0.6, 1.75, rubber);
    } else if (type === 1) {
      panel(-1, 1.98, 0, 5.33, 2.29, w, white);
      panel(2.72, 1.61, 0, 1.91, 2.2, w, 0xffffff, 0.18);
      panel(2.8, 2.05, 0, 1.83, 0.77, w + 0.03, glass);
      if (!far)
        for (let i = 0; i < 7; i++)
          panel(-3.22 + i * 0.67, 2, 0, 0.06, 2.13, w + 0.05, 0xb7c5cc);
    } else {
      panel(0, 1.64, 0, length, 2.55, w, 0xffffff, 0.16);
      panel(0, 2.02, 0, length + 0.02, 1.12, w + 0.05, glass);
      panel(0, 2.98, 0, 5, 0.28, 1.7, white);
      if (!far)
        for (let x = -4; x < 4; x += 1.07)
          panel(x, 2, 0, 0.09, 1.15, w + 0.1, rubber);
    }
    if (!far) {
      panel(length / 2, 0.55, 0, 0.05, 0.22, 1.15, rubber);
      panel(-length / 2, 0.48, 0, 0.1, 0.13, w * 0.94, rubber);
      panel(-length / 2, 0.72, 0, 0.08, 0.19, 0.55, white);
      for (const side of [-1, 1]) {
        panel(
          length * 0.21,
          1.19,
          side * (w / 2 + 0.065),
          0.28,
          0.15,
          0.19,
          rubber,
        );
        panel(0, 0.45, (side * w) / 2, length * 0.87, 0.1, 0.05, rubber);
      }
      for (const k of [-1, 1])
        panel(length / 2, 0.84, k * 0.68, 0.07, 0.26, 0.38, 0xfff8cf);
    }
    return pool(mergeGeometries(pieces));
  }
  const shapes = kinds.map((_, i) => [template(i, false), template(i, true)]);
  const tires = pool(
    new T.CylinderGeometry(0.35, 0.35, 0.28, 12).rotateX(Math.PI / 2),
    256,
  );
  const hubs = pool(new T.BoxGeometry(0.37, 0.095, 0.31), 256);
  const brakes = pool(new T.BoxGeometry(0.09, 0.23, 0.42), 128, true);
  const contact = pool(new T.BoxGeometry(1, 0.01, 1), 64, true);
  contact.material.transparent = true;
  contact.material.opacity = 0.42;
  contact.material.depthWrite = false;
  const meshes = [...shapes.flat(), tires, hubs, brakes, contact];
  const obj = new T.Object3D(),
    local = new T.Object3D(),
    matrix = new T.Matrix4(),
    color = new T.Color();
  function put(mesh, m, c) {
    mesh.setMatrixAt(mesh.count, m);
    mesh.setColorAt(mesh.count++, color.set(c));
  }
  return (cars, camera) => {
    for (const mesh of meshes) mesh.count = 0;
    cars.forEach((c, i) => {
      const { x, z, yaw } = c.l.point(c.s);
      local.position.set(x, 0.127, z);
      local.rotation.set(0, -yaw, 0);
      local.scale.set(c.length, 1, c.type ? 2.45 : 1.95);
      local.updateMatrix();
      put(contact, local.matrix, 0x111d29);
      local.scale.setScalar(1);
      obj.position.set(x, 0.09 + c.heave, z);
      const far = camera.position.distanceToSquared(obj.position) > 145 ** 2;
      obj.rotation.set(c.roll, -yaw, c.pitch, "YZX");
      obj.updateMatrix();
      if (!c.custom)
        put(
          shapes[c.type][+far],
          obj.matrix,
          c.type === 2 ? 0xffac23 : paints[i % paints.length],
        );
      for (const side of [-1, 1]) {
        local.position.set(-c.length / 2, 0.82, side * 0.68);
        local.rotation.set(0, 0, 0);
        local.updateMatrix();
        put(
          brakes,
          matrix.multiplyMatrices(obj.matrix, local.matrix),
          c.a < -0.5 || c.v < 0.2 ? 0xff2424 : 0x90262c,
        );
        if (far) continue;
        obj.rotation.set(0, -yaw, 0);
        obj.updateMatrix();
        for (const end of [-1, 1]) {
          local.position.set(
            end * c.length * 0.31,
            0.35 - c.heave,
            side * (c.type ? 0.99 : 0.83),
          );
          const delta = c.l.point(c.s + 1).yaw - yaw;
          local.rotation.set(
            0,
            end === 1 ? -Math.sin(delta) * c.length * 0.62 : 0,
            -c.spin,
            "YZX",
          );
          local.updateMatrix();
          matrix.multiplyMatrices(obj.matrix, local.matrix);
          put(tires, matrix, rubber);
          put(hubs, matrix, white);
        }
        obj.rotation.set(c.roll, -yaw, c.pitch, "YZX");
        obj.updateMatrix();
      }
    });
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}
