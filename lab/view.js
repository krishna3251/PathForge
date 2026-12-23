import { pointerXY } from "./picking.mjs";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import glb from "../examples/Alpine-42.glb";

export async function createView(host, world, onTile) {
  const { size, tiles, goal } = world,
    mid = (size - 1) / 2;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const canvas = renderer.domElement;
  host.prepend(canvas);
  let dirty = true;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-22, 22, 22, -22, 0.1, 220);
  const orbit = new OrbitControls(camera, canvas);
  orbit.addEventListener("change", () => (dirty = true));
  orbit.minZoom = 0.7;
  orbit.maxZoom = 6;
  orbit.maxPolarAngle = 1.32;
  orbit.enablePan = false;
  let follow = false;
  function cameraMode(mode) {
    dirty = true;
    follow = mode;
    orbit.enabled = !mode;
    orbit.target.set(0, 0, 0);
    camera.position.set(16, 62, 48);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    orbit.update();
  }
  cameraMode(false);
  function resize() {
    dirty = true;
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const half = Math.max(22.5, (22.5 * h) / w);
    camera.top = half;
    camera.bottom = -half;
    camera.right = (half * w) / h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();
  const sun = new T.DirectionalLight(0xffe5c0, 2.5);
  sun.position.set(-22, 40, 12);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -27,
    right: 27,
    top: 27,
    bottom: -27,
    near: 1,
    far: 95,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.035;
  scene.add(sun, new T.HemisphereLight(0xe6f5ff, 0xb7ad91, 1.75));
  const { scene: model } = await new GLTFLoader().parseAsync(glb.buffer, "");
  // Replace Blender's static path with live solver geometry.
  const baked = model.getObjectByName("Path");
  if (
    !baked ||
    baked.userData.node_ids[0] !== world.start ||
    baked.userData.node_ids.at(-1) !== goal
  )
    throw Error("Map and GLB differ");
  baked.removeFromParent();
  model.updateMatrixWorld(true);
  const groups = new Map();
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    const key = obj.geometry.uuid + obj.material.uuid;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(obj);
  });
  for (const group of groups.values()) {
    const first = group[0];
    if (group.length === 1) {
      first.receiveShadow = first.castShadow = true;
      continue;
    }
    const batch = new T.InstancedMesh(
      first.geometry,
      first.material,
      group.length,
    );
    group.forEach((mesh, i) => {
      batch.setMatrixAt(i, mesh.matrixWorld);
      mesh.visible = false;
    });
    batch.castShadow = batch.receiveShadow = true;
    scene.add(batch);
  }
  scene.add(model);
  renderer.shadowMap.needsUpdate = true;
  const ground = model.getObjectByName("Ridgelines");
  const ray = new T.Raycaster();
  const pos = (id) =>
    new T.Vector3(
      (id % size) - mid,
      Math.max(0.26, tiles[id].height * 0.26),
      Math.floor(id / size) - mid,
    );
  const basic = (color) => new T.MeshBasicMaterial({ color });
  function marker(color, radius) {
    const group = new T.Group();
    const m = basic(color);
    m.depthTest = false;
    m.depthWrite = false;
    group.renderOrder = 4;
    const ring = new T.Mesh(new T.TorusGeometry(radius, 0.088, 8, 28), m);
    ring.rotation.x = Math.PI / 2;
    const orb = new T.Mesh(new T.IcosahedronGeometry(radius * 0.72, 1), m);
    orb.position.y = 0.5;
    group.add(ring, orb);
    scene.add(group);
    return group;
  }
  const target = marker(0xff4161, 0.66),
    bot = marker(0x16ffd1, 0.58);
  target.position.copy(pos(goal));
  target.position.y += 0.35;
  const line = new T.Mesh(new T.BufferGeometry(), basic(0xffc12d));
  scene.add(line);
  const count = tiles.length;
  function instances(geo, mat) {
    const mesh = new T.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  }
  line.renderOrder = 2;
  line.material.depthTest = false;
  line.material.depthWrite = false;
  const blocks = instances(
    new T.BoxGeometry(0.93, 1.35, 0.93),
    basic(0xff4156),
  );
  const explored = instances(
    new T.BoxGeometry(0.84, 0.055, 0.84),
    new T.MeshBasicMaterial({
      color: 0x228dff,
      transparent: true,
      opacity: 0.72,
    }),
  );
  function populate(mesh, ids, dy) {
    dirty = true;
    const mat = new T.Matrix4();
    mesh.count = ids.length;
    ids.forEach((id, i) => {
      let p = pos(id);
      p.y += dy;
      mesh.setMatrixAt(i, mat.makeTranslation(p));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.boundingSphere = null;
  }
  function route(path, closed) {
    populate(blocks, [...closed], 0.69);
    line.geometry.dispose();
    line.visible = path.length > 1;
    if (line.visible) {
      const pts = path.map((id) => {
        let p = pos(id);
        p.y += 0.32;
        return p;
      });
      line.geometry = new T.TubeGeometry(
        new T.CatmullRomCurve3(pts),
        path.length * 5,
        0.126,
        6,
        false,
      );
    }
  }
  let down;
  canvas.addEventListener("pointerdown", (e) => {
    down = e.isPrimary ? [e.clientX, e.clientY] : null;
  });
  canvas.addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6)
      return;
    const b = canvas.getBoundingClientRect();
    const xy = pointerXY(e.clientX, e.clientY, b);
    ray.setFromCamera(new T.Vector2(...xy), camera);
    const hit = ray.intersectObjects([blocks, ground], true)[0];
    // A visible bridge spans empty space above the riverbed. Use the deck
    // plane when the terrain ray misses a triangle or hits submerged ground.
    const deck = ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0), -0.26),
      new T.Vector3(),
    );
    if (!hit && !deck) return;
    const p =
      hit?.object === blocks
        ? new T.Vector3().setFromMatrixPosition(
            new T.Matrix4().fromArray(
              blocks.instanceMatrix.array,
              16 * hit.instanceId,
            ),
          )
        : hit && hit.point.y >= 0
          ? hit.point
          : deck;
    if (!p) return;
    const x = Math.round(p.x + mid),
      y = Math.round(p.z + mid);
    if (x >= 0 && y >= 0 && x < size && y < size) onTile(y * size + x);
  });
  const drops = new Float32Array(1200 * 3);
  for (let i = 0; i < drops.length; i += 3) {
    drops[i] = (Math.random() - 0.5) * size;
    drops[i + 1] = Math.random() * 13;
    drops[i + 2] = (Math.random() - 0.5) * size;
  }
  const rain = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.BufferAttribute(drops, 3),
    ),
    new T.PointsMaterial({
      size: 2.2,
      color: 0xc1edff,
      transparent: true,
      opacity: 0.72,
    }),
  );
  scene.add(rain);
  const offset = new T.Vector3(6, 12, 12);
  function frame(from, to, frac, mode, dt) {
    if (
      !dirty &&
      !follow &&
      mode === "clear" &&
      frac === 0 &&
      bot.userData.last === from &&
      !rain.visible
    )
      return;
    dirty = frac !== 0;
    bot.userData.last = from;
    bot.position.copy(pos(from)).lerp(pos(to), frac);
    bot.position.y += 0.42;
    if (follow) {
      camera.position.lerp(
        bot.position.clone().add(offset),
        1 - Math.exp(-5 * dt),
      );
      camera.lookAt(bot.position);
      camera.zoom = 2.25;
      camera.updateProjectionMatrix();
    }
    rain.visible = mode !== "clear";
    sun.intensity = mode === "clear" ? 2.5 : mode === "rain" ? 1.4 : 0.65;
    if (rain.visible) {
      rain.geometry.setDrawRange(0, mode === "rain" ? 560 : 1200);
      for (let i = 1; i < drops.length; i += 3)
        drops[i] = (drops[i] + 13 - dt * (mode === "rain" ? 11 : 19)) % 13;
      rain.geometry.attributes.position.needsUpdate = true;
    }
    renderer.render(scene, camera);
  }
  return {
    frame,
    route,
    cameraMode,
    show: (ids) => populate(explored, ids, 0.17),
  };
}
