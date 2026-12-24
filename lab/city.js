import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { city, tick, dt, junctions } from "./streets.mjs";
import { district } from "./district.js";
import { motors } from "./motors.js";
import layout from "./blocks.json";

const $ = (id) => document.getElementById(id);
function start() {
  const renderer = new T.WebGLRenderer({ antialias: true });
  const host = $("stage");
  host.prepend(renderer.domElement);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(46, 1, 0.2, 800);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.maxPolarAngle = 1.37;
  controls.minDistance = 18;
  controls.maxDistance = 325;
  const sun = new T.DirectionalLight(0xffe6c2, 2.25);
  sun.position.set(-85, 125, 62);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -150,
    right: 150,
    top: 150,
    bottom: -150,
    near: 0.5,
    far: 350,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.09;
  sun.shadow.bias = -0.00023;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const sky = new T.HemisphereLight(0xd7eaff, 0xc6afa0, 1.65);
  scene.add(sun, sky);
  scene.background = new T.Color(0xc2dce8);
  scene.fog = new T.Fog(scene.background, 155, 360);
  const buildings = district(scene),
    vehicles = motors(scene);
  let sim,
    mode = "orbit",
    running = true,
    eco = false,
    dusk = false,
    car = 0,
    node = 0,
    elapsed = 0,
    adaptive = true;
  const focus = new T.Vector3(),
    dest = new T.Vector3(),
    aim = new T.Vector3();
  const pressed = (id, on) => $(id).setAttribute("aria-pressed", String(on));
  function resize() {
    renderer.setPixelRatio(Math.min(eco ? 1 : 1.6, devicePixelRatio));
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();
  function reset() {
    sim = city(+$("density").value);
    sim.adaptive = adaptive;
    elapsed = 0;
    car = 0;
    $("count").textContent = sim.cars.length;
  }
  function policy(on) {
    sim.adaptive = adaptive = on;
    pressed("adaptive", on);
    pressed("fixed", !on);
    $("lesson").textContent = on
      ? "After 8 seconds, an empty approach or a heavy opposing queue can trigger a change. Green lasts up to 18 seconds."
      : "Each direction gets 12 seconds of green. Both modes add amber and wait for the crossing to clear.";
  }
  function view(m) {
    if (m === "junction" && mode === m) node = (node + 1) % 4;
    mode = m;
    controls.enabled = m === "orbit";
    for (const key of ["orbit", "follow", "junction"]) pressed(key, m === key);
    if (controls.enabled) {
      controls.target.set(0, 0, 0);
      camera.position
        .set(76, 112, 116)
        .multiplyScalar(camera.aspect < 1 ? 1.18 : 1);
      controls.update();
    }
  }
  function play(on) {
    running = on;
    $("run").textContent = on ? "Pause" : "Run";
  }
  reset();
  policy(true);
  view("orbit");
  $("run").onclick = () => play(!running);
  $("step").onclick = () => {
    play(false);
    for (let i = 0; i < 60; i++) tick(sim);
  };
  $("reset").onclick = reset;
  $("density").oninput = () => ($("count").textContent = $("density").value);
  $("density").onchange = reset;
  $("adaptive").onclick = () => policy(true);
  $("fixed").onclick = () => policy(false);
  for (const m of ["orbit", "junction", "follow"]) $(m).onclick = () => view(m);
  $("next").onclick = () => {
    car = (car + 1) % sim.cars.length;
    view("follow");
  };
  $("eco").onclick = () => {
    eco = !eco;
    pressed("eco", eco);
    sun.castShadow = !eco;
    renderer.shadowMap.needsUpdate = true;
    resize();
  };
  $("dusk").onclick = () => {
    dusk = !dusk;
    pressed("dusk", dusk);
    sun.color.set(dusk ? 0xff9951 : 0xffe6c2);
    sun.intensity = dusk ? 1.65 : 2.25;
    sky.intensity = dusk ? 0.8 : 1.65;
    scene.background.set(dusk ? 0xe09c87 : 0xc2dce8);
    scene.fog.color.copy(scene.background);
  };
  const names = ["NW", "NE", "SE", "SW"];
  const fmt = (n) => String(Math.floor(n)).padStart(2, "0");
  function report(c, fps) {
    $("clock").textContent =
      fmt(sim.time / 60 + 1e-7) + ":" + fmt((sim.time + 1e-6) % 60);
    $("badge").textContent = layout.blocks.length + " blocks · " + fps + " FPS";
    $("readout").textContent =
      mode === "junction"
        ? names[node] + " · " + sim.lights[node].stage.toUpperCase()
        : c.name + " " + (car + 1) + " · " + Math.round(c.v * 3.6) + " km/h";
    $("lights").innerHTML = sim.lights
      .map(
        (l, i) =>
          "<div><b>" +
          names[i] +
          "</b>" +
          l.queue
            .map((q, a) => {
              const color =
                l.axis !== a || l.stage === "clear"
                  ? "#ff796a"
                  : l.stage === "green"
                    ? "#72f1c1"
                    : "#ffc966";
              return (
                '<span style="color:' +
                color +
                '">' +
                (a ? "N/S" : "E/W") +
                " · " +
                q +
                '<i><em style="width:' +
                Math.min(100, (100 * q) / 8) +
                "%;background:" +
                color +
                '"></em></i></span>'
              );
            })
            .join("") +
          "<b>" +
          l.passed +
          "</b></div>",
      )
      .join("");
    const mean =
      (sim.cars.reduce((a, v) => a + v.v, 0) * 3.6) / sim.cars.length;
    $("stats").innerHTML = [
      ["Mean speed", mean.toFixed(1) + " km/h"],
      ["Stopped", sim.cars.filter((c) => c.v < 0.5).length],
      [
        "Stop time per vehicle",
        (sim.delay / sim.cars.length).toFixed(1) + " s",
      ],
      ["Crossings", sim.lights.reduce((n, l) => n + l.passed, 0)],
    ]
      .map(
        ([k, v]) =>
          '<div class="between">' + k + "<strong>" + v + "</strong></div>",
      )
      .join("");
  }
  let prev = performance.now(),
    stats = prev,
    frames = 0,
    refresh = -Infinity,
    fps = 0;
  function frame(now) {
    if (document.hidden) {
      prev = now;
      requestAnimationFrame(frame);
      return;
    }
    if (eco && now - prev < 32) {
      requestAnimationFrame(frame);
      return;
    }
    const delta = Math.min(0.2, (now - prev) / 1000);
    prev = now;
    if (running) elapsed += delta * Number($("rate").value);
    while (elapsed >= dt) {
      tick(sim);
      elapsed -= dt;
    }
    const c = sim.cars[car];
    if (mode === "orbit") {
      controls.update();
      focus.copy(controls.target);
    } else {
      if (mode === "junction") {
        const [x, z] = junctions[node];
        dest.set(x + 12, 27, z + 21);
        aim.set(x, 0, z);
      } else {
        const p = c.l.point(c.s - 8 - c.length * 0.65),
          q = c.l.point(c.s + 4);
        dest.set(p.x, 5.2 + c.length * 0.18, p.z);
        aim.set(q.x, 1.3, q.z);
      }
      const blend = 1 - Math.exp(-delta * 6);
      camera.position.lerp(dest, blend);
      focus.lerp(aim, blend);
      camera.lookAt(focus);
    }
    buildings(sim.lights, camera, dusk);
    vehicles(sim.cars, camera);
    renderer.render(scene, camera);
    frames++;
    if (now - stats >= 1000) {
      fps = ((frames * 1000) / (now - stats)).toFixed(1);
      frames = 0;
      stats = now;
    }
    if (now - refresh > 160) {
      report(c, fps);
      refresh = now;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
try {
  start();
} catch (error) {
  $("readout").textContent = "City unavailable. Check WebGL 2 support.";
  console.error(error);
}
