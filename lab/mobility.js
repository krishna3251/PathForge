import { finish } from "./river.js";
import { classroom } from "./lessons.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import model from "./response.glb";
import { motors } from "./motors.js";
import { metro } from "./metro.js";
import {
  create,
  advance,
  detect,
  dispatch,
  target,
  incident,
  nodes,
  names,
  pose,
  turnSignal,
} from "./navigation.mjs";

const $ = (id) => document.getElementById(id);
async function start() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(46, 1, 0.3, 650);
  const renderer = new T.WebGLRenderer({ antialias: true });
  $("stage").prepend(renderer.domElement);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.maxPolarAngle = 1.4;
  controls.minDistance = 28;
  controls.maxDistance = 345;
  const fx = finish(renderer, scene, camera, $("effects"));
  const resize = () => {
    const w = $("stage").clientWidth,
      h = $("stage").clientHeight;
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
    renderer.setSize(w, h, false);
    fx.resize();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe($("stage"));
  resize();
  const sky = new T.HemisphereLight(0xddefff, 0xada0a5, 1.6),
    sun = new T.DirectionalLight(0xffdfb7, 2);
  sun.position.set(-90, 138, 70);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -155,
    right: 155,
    top: 155,
    bottom: -155,
    near: 1,
    far: 380,
  });
  sun.shadow.normalBias = 0.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  scene.add(sky, sun);
  const city = metro(scene),
    fleet = motors(scene);
  const suv = (await new GLTFLoader().parseAsync(model.buffer, "")).scene;
  scene.add(suv);
  const beam = new T.SpotLight(0xffefbb, 500, 39, 0.48, 0.53, 1.25);
  scene.add(beam, beam.target);
  const beacon = new T.Mesh(
    new T.BoxGeometry(0.31, 0.21, 1.08),
    new T.MeshBasicMaterial(),
  );
  beacon.position.y = 2;
  suv.add(beacon);
  const headlights = new T.InstancedMesh(
    new T.SphereGeometry(0.126, 8, 6),
    new T.MeshBasicMaterial({ color: 0xfff6ce }),
    24,
  );
  const pool = new T.InstancedMesh(
    new T.CircleGeometry(1, 16).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0xffefac,
      transparent: true,
      opacity: 0.17,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    12,
  );
  pool.frustumCulled = headlights.frustumCulled = false;
  scene.add(headlights, pool);
  const gold = new T.MeshBasicMaterial({
    color: 0x78ffdb,
    depthTest: false,
    transparent: true,
    opacity: 0.85,
  });
  const route = new T.Mesh(new T.BufferGeometry(), gold);
  route.renderOrder = 4;
  scene.add(route);
  let sim = create(),
    night = false,
    mode = "orbit",
    running = true,
    time = 0,
    oldRoute = "",
    crash = null;
  const press = (id, on) => $(id).setAttribute("aria-pressed", String(on));
  function light() {
    press("night", night);
    scene.background = new T.Color(night ? 0x162e49 : 0xb6d6eb);
    scene.fog = new T.Fog(scene.background, 170, night ? 335 : 410);
    sky.intensity = night ? 0.93 : 1.64;
    sun.intensity = night ? 1.18 : 2.2;
    sun.color.set(night ? 0x8dbaff : 0xffe1b4);
    if (sim.rain) {
      scene.background.set(night ? 0x192438 : 0x91adbd);
      scene.fog.color.copy(scene.background);
      scene.fog.near = 70;
      scene.fog.far = 240;
      sun.intensity *= 0.46;
    }
    beam.visible = pool.visible = headlights.visible = night || sim.rain;
  }
  light();
  const focus = new T.Vector3(),
    obj = new T.Object3D();
  function view(key) {
    mode = key;
    controls.enabled = mode === "orbit";
    for (const k of ["orbit", "follow", "circle", "river", "map"])
      press(k, k === key);
    if (controls.enabled) {
      camera.position.set(65, 141, 145);
      controls.target.set(0, 0, 0);
      controls.update();
    }
  }
  view(mode);
  function play(on) {
    running = on && !crash;
    $("run").textContent = running ? "Pause" : "Run";
  }
  function say(t) {
    $("event").textContent = t;
  }
  for (const k of ["orbit", "follow", "circle", "river", "map"])
    $(k).onclick = () => view(k);
  $("night").onclick = () => {
    night = !night;
    light();
  };
  $("run").onclick = () => play(!running);
  $("adaptive").onclick = () => {
    sim.adaptive = !sim.adaptive;
    press("adaptive", sim.adaptive);
    say(
      sim.adaptive
        ? "Empty greens can end early. A busy approach gets up to nine seconds when others are waiting."
        : "Fixed cycle · Six seconds of green before amber when clear.",
    );
  };
  $("rain").onclick = () => {
    sim.rain = !sim.rain;
    press("rain", sim.rain);
    $("passing").disabled = sim.rain;
    $("weather").textContent = sim.rain
      ? "Wet road · Following time +0.85 s · No new passes"
      : "Dry road · Normal following distance";
    say(
      sim.rain
        ? "Drivers ease off the accelerator and brake earlier on wet roads."
        : "Dry grip restored.",
    );
    light();
  };
  $("passing").onclick = () => {
    sim.allowPass = !sim.allowPass;
    press("passing", sim.allowPass);
    say(
      sim.allowPass
        ? "The SUV will assess the next opportunity."
        : "Current manoeuvres finish before passing is disabled.",
    );
  };
  $("space").oninput = () => {
    sim.headway = +$("space").value;
    $("seconds").textContent = sim.headway.toFixed(1) + " s";
  };
  function reset(run) {
    sim = create();
    sim.adaptive = run;
    press("adaptive", run);
    press("rain", false);
    $("weather").textContent = "Dry road · Normal following distance";
    $("passing").disabled = false;
    light();
    time = 0;
    crash = null;
    play(run);
    $("space").value = 1.2;
    $("space").oninput();
    press("passing", true);
    say("New fleet dispatched.");
    view("orbit");
  }
  function tick() {
    if (crash) return;
    advance(sim);
    const stop = coach.tick();
    if ((crash = detect(sim))) {
      play(false);
      say(
        "Contact detected between vehicles " +
          crash.map((n) => n + 1).join(" and ") +
          ". Reset to restart.",
      );
    }
    return stop || crash;
  }
  $("step").onclick = () => {
    play(false);
    for (let i = 0; i < 60; i++) if (tick()) break;
  };
  names.forEach((n, i) => $("goal").add(new Option(n, i)));
  $("goal").onchange = () => {
    sim.cars[0].emergency = false;
    target(sim, +$("goal").value);
    say("New destination selected. The current road stays committed.");
  };
  $("incident").onclick = () => {
    incident(sim);
    say(
      sim.closed === null
        ? "All roads open."
        : names[Math.floor(sim.closed / 10)] +
            " – " +
            names[sim.closed % 10] +
            " closed. Vehicles already on this road may exit.",
    );
  };
  $("rescue").onclick = () => {
    dispatch(sim);
    view("follow");
    say(
      "Emergency priority requested. Occupied junctions and pedestrian crossings clear first.",
    );
  };
  $("cross").onclick = () => {
    const c = sim.cars[0],
      i = c.b === 4 ? (c.curve ? c.next : (c.plan[1] ?? 1)) : c.b;
    walk(i);
  };
  function walk(i) {
    sim.lights[i].request = true;
    say(
      "Walk requested at " +
        names[i] +
        ". Vehicles yield for five seconds once clear.",
    );
    mode = "walk";
    controls.enabled = false;
    walkNode = i;
    for (const id of ["orbit", "follow", "circle", "river", "map"])
      press(id, false);
  }
  let walkNode = 0;
  const coach = classroom({ scene: () => sim, reset, play, view, walk });
  function report(c) {
    coach.report(sim, c);
    $("clock").textContent = [
      Math.floor(sim.time / 60),
      Math.floor((sim.time + 0.00001) % 60),
    ]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
    $("readout").textContent =
      (c.emergency ? "Priority" : c.pass ? "Passing" : "SUV 01") +
      " · " +
      Math.round(c.v * 3.6) +
      " km/h";
    $("badge").textContent = sim.lights.some((l) => l.walk)
      ? "Walk phase"
      : "12 vehicles";
    $("signal").textContent = crash ? "Contact" : running ? "Live" : "Paused";
    $("goal").value = String(c.goal);
    $("cross").disabled = sim.lights.some((l) => l.walk || l.request);
    $("incident").disabled = sim.closed === null && c.plan.length < 2;
    $("incident").textContent =
      sim.closed === null ? "Close next road" : "Reopen road";
    $("stats").innerHTML = [
      ["Arrivals", sim.delivered],
      ["GPS detours", sim.reroutes],
      ["Overtakes", sim.passes],
      ["Signal overrides", sim.priority],
      ["Walk phases", sim.walks],
      ["Green extensions", sim.extensions],
    ]
      .map(
        ([k, v]) =>
          '<div class="between">' + k + "<strong>" + v + "</strong></div>",
      )
      .join("");
    const path = mode === "map" && sim.search ? sim.search.path : c.plan;
    const key = path.join(",");
    if (oldRoute !== key) {
      oldRoute = key;
      $("gps").textContent = c.plan.map((n) => names[n]).join(" → ");
      route.geometry.dispose();
      route.visible = path.length > 1;
      if (route.visible)
        route.geometry = new T.TubeGeometry(
          new T.CatmullRomCurve3(
            path.map((i) => nodes[i].clone().setY(0.5)),
            false,
            "catmullrom",
            0,
          ),
          80,
          0.43,
          6,
          false,
        );
    }
    route.visible = path.length > 1 && mode !== "river" && mode !== "study";
    gold.opacity = mode === "follow" ? 0.15 : 0.85;
  }
  const indicators = new T.InstancedMesh(
    new T.SphereGeometry(0.14, 8, 6),
    new T.MeshBasicMaterial({ color: 0xffae12 }),
    sim.cars.length * 2,
  );
  indicators.frustumCulled = false;
  scene.add(indicators);
  const cars = sim.cars.map((c, i) => ({
    l: { point: (s) => pose(sim.cars[i], s) },
    custom: i === 0,
  }));
  const pins = names.map((name, i) => {
    const tag = document.createElement("span");
    tag.className = "pin";
    tag.hidden = true;
    $("stage").append(tag);
    return tag;
  });
  // Stop spending GPU time while the learner reads a paused experiment.
  let dirty = true,
    settle = 0;
  function invalidate() {
    dirty = true;
    settle = performance.now() + 850;
  }
  for (const event of ["click", "input", "resize", "visibilitychange"])
    window.addEventListener(event, invalidate);
  controls.addEventListener("change", () => {
    dirty = true;
  });
  new ResizeObserver(invalidate).observe($("stage"));
  let prev = performance.now(),
    last = -1e3;
  function frame(now) {
    let delta = Math.min(0.25, (now - prev) / 1000);
    prev = now;
    if (document.hidden || (!running && !dirty && now > settle)) {
      requestAnimationFrame(frame);
      return;
    }
    dirty = false;
    if (running) time += delta * Number($("rate").value);
    while (time >= 1 / 60) {
      if (tick()) {
        time = 0;
        break;
      }
      time -= 1 / 60;
    }
    const c = sim.cars[0],
      p = pose(c),
      f = new T.Vector3(Math.cos(p.yaw), 0, Math.sin(p.yaw));
    suv.position.set(p.x, 0.1 + c.heave, p.z);
    suv.rotation.set(c.roll, -p.yaw, c.pitch, "YZX");
    beacon.visible = c.emergency;
    beacon.material.color.set((sim.time * 6) % 2 < 1 ? 0x258cff : 0xff3131);
    indicators.count = 0;
    indicators.material.color.set(0xffa213).multiplyScalar(2.6);
    beam.position.copy(suv.position).addScaledVector(f, 2.25);
    beam.position.y = 1.1;
    beam.target.position.copy(suv.position).addScaledVector(f, 12);
    if (mode === "study") {
      const truck = pose(sim.cars[1]);
      const aim = new T.Vector3((p.x + truck.x) / 2, 1.7, (p.z + truck.z) / 2);
      const desired = aim
        .clone()
        .add(
          new T.Vector3(-10, 15, 21).multiplyScalar(
            Math.max(1, 1.22 / camera.aspect),
          ),
        );
      if (sim.time < 0.3) {
        focus.copy(aim);
        camera.position.copy(desired);
      }
      const ease = 1 - Math.exp(-delta * 5);
      focus.lerp(aim, ease);
      camera.position.lerp(desired, ease);
      camera.lookAt(focus);
      if (sim.time > 8) view("follow");
    } else if (mode === "map" && sim.search) {
      camera.position.set(0, Math.max(280, 258 / camera.aspect), 45);
      focus.set(0, 0, 0);
      camera.lookAt(focus);
    } else if (mode === "river") {
      const angle = sim.time * 0.025;
      camera.position.set(
        -61 + Math.sin(angle) * 53,
        34,
        173 + Math.cos(angle) * 2,
      );
      focus.set(-46, 2, 126);
      camera.lookAt(focus);
    } else if (mode === "orbit") {
      controls.update();
      focus.copy(controls.target);
    } else {
      const follow = mode === "follow",
        aim = follow
          ? suv.position.clone().addScaledVector(f, 6)
          : nodes[mode === "walk" ? walkNode : 4].clone();
      const dest = follow
        ? suv.position.clone().addScaledVector(f, -12).setY(6.6)
        : aim.clone().add(new T.Vector3(11, 48, 29));
      const weight = running ? 1 - Math.exp(-delta * 5) : 1;
      camera.position.lerp(dest, weight);
      focus.lerp(aim, weight);
      camera.lookAt(focus);
    }
    sim.cars.forEach((v, i) => {
      Object.assign(cars[i], {
        s: v.s,
        type: v.type,
        a: v.aLong,
        v: v.v,
        length: v.length,
        spin: v.spin,
        heave: v.heave,
        pitch: v.pitch,
        roll: v.roll,
      });
      const { x, z, yaw } = pose(v),
        dx = Math.cos(yaw),
        dz = Math.sin(yaw);
      obj.rotation.y = -yaw;
      obj.scale.set(1, 1, 1);
      for (let j = 0; j < 2; j++) {
        const k = j ? -0.67 : 0.67;
        obj.position.set(
          x + dx * (v.length / 2 + 0.04) - dz * k,
          1,
          z + dz * (v.length / 2 + 0.04) + dx * k,
        );
        obj.updateMatrix();
        headlights.setMatrixAt(2 * i + j, obj.matrix);
      }
      const side = turnSignal(v) * (v.type ? 1.04 : 0.84);
      if (side && (sim.time + i * 0.11) % 0.72 < 0.38) {
        for (const end of [-1, 1]) {
          const reach = end * (v.length / 2 + 0.03);
          obj.position.set(
            x + dx * reach - dz * side,
            0.91,
            z + dz * reach + dx * side,
          );
          obj.updateMatrix();
          indicators.setMatrixAt(indicators.count++, obj.matrix);
        }
      }
      obj.scale.set(4, 1, 1.66);
      obj.position.set(
        x + dx * (v.length / 2 + 4),
        0.108,
        z + dz * (v.length / 2 + 4),
      );
      obj.updateMatrix();
      pool.setMatrixAt(i, obj.matrix);
    });
    indicators.instanceMatrix.needsUpdate = true;
    headlights.instanceMatrix.needsUpdate =
      pool.instanceMatrix.needsUpdate = true;
    camera.updateMatrixWorld();
    pins.forEach((pin, i) => {
      const frame = sim.search;
      pin.hidden = mode !== "map" || !frame;
      if (pin.hidden) return;
      const ndc = nodes[i].clone().project(camera),
        visit = frame.visited.indexOf(i) + 1;
      pin.style.left = (1 + ndc.x) * 50 + "%";
      pin.style.top = (1 - ndc.y) * 50 + "%";
      pin.dataset.state =
        i === frame.current
          ? "current"
          : visit
            ? "visited"
            : frame.pending.includes(i)
              ? "waiting"
              : "";
      pin.textContent = (visit ? visit + " · " : "") + names[i];
    });
    for (const [k, i] of [
      ["ident", 0],
      ["other", 1],
    ]) {
      $(k).hidden = mode !== "study";
      if (mode !== "study") continue;
      const v = sim.cars[i],
        pt = pose(v);
      const ndc = new T.Vector3(pt.x, i ? 4.6 : 3, pt.z).project(camera);
      $(k).style.left = (ndc.x + 1) * 50 + "%";
      const passing = Math.abs(p.x - pose(sim.cars[1]).x) < 10;
      $(k).style.top = (1 - ndc.y) * 50 + (passing && i ? 14 : 0) + "%";
      $(k).textContent =
        (i ? "Truck" : "SUV") + " · " + Math.round(v.v * 3.6) + " km/h";
    }
    city(sim, night);
    fleet(cars, camera);
    if (now - last > 130 || !running) {
      report(c);
      last = now;
    }
    // Keep the overhead lesson map readable above the fog layer.
    const fog = scene.fog;
    if (mode === "map") scene.fog = null;
    fx.render(night);
    scene.fog = fog;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
start().catch((e) => {
  console.error(e);
  $("readout").textContent = "Check WebGL 2 and hardware acceleration.";
});
