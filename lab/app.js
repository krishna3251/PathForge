import { crossing, patrolAt } from "../dist/traffic.js";
import { Lab } from "../dist/lab.js";
import { createView } from "./view.js";
const $ = (id) => document.getElementById(id);
const names = {
  dstar: "D* Lite",
  astar: "A*",
  bfs: "BFS",
  dfs: "DFS",
  bidirectional: "Bi-BFS",
  greedy: "Greedy",
  dijkstra: "Dijkstra",
};
const lessons = {
  dstar:
    "Repairs previous search results when you change the map. Try blocking the gold route.",
  astar:
    "Uses cost so far and estimated distance to find a minimum-cost route.",
  bfs: "Explores in layers to minimize steps. Terrain costs still count toward the trip.",
  dfs: "Explores one branch deeply. Its first route can be longer or more expensive.",
  bidirectional: "Searches from both ends to minimize the number of steps.",
  greedy:
    "Heads toward the destination using distance alone. Shortcuts can be expensive.",
  dijkstra:
    "Expands the cheapest known option first to minimize the total cost.",
};
for (const [k, v] of Object.entries(names)) $("algo").add(new Option(v, k));
async function start() {
  let lab = new Lab(),
    playing = false,
    editing = false,
    progress = 0,
    trace = 0,
    showing = false,
    choice,
    plans,
    index = 0;
  let patrol = false,
    heat = false,
    ticks = 0,
    waits = 0,
    schedule = null,
    history = new Map();
  const complete = () => lab.arrived && agents.every((a) => a.id === a.goal);
  function traffic() {
    const list = agents.slice();
    if (patrol)
      list.push({
        id: patrolAt(ticks),
        path: [
          patrolAt(Math.max(0, ticks - 1)),
          patrolAt(ticks),
          patrolAt(ticks + 1),
          patrolAt(ticks + 2),
        ],
        index: 1,
        patrol: true,
      });
    return list;
  }
  function record() {
    for (const id of [lab.position, ...traffic().map((a) => a.id)])
      history.set(id, (history.get(id) ?? 0) + 1);
    if (heat) view.heat(history);
  }
  function graph(bench) {
    $("chart").replaceChildren();
    if (!bench) return;
    const max = Math.max(0.001, ...bench.map((r) => r.ms));
    for (const { key, ms } of bench) {
      const row = document.createElement("div");
      row.innerHTML =
        "<span>" +
        names[key] +
        '</span><div><i style="width:' +
        (100 * ms) / max +
        '%"></i></div><span>' +
        (ms === 0 ? "&lt; resolution" : ms.toFixed(2) + " ms") +
        "</span>";
      $("chart").append(row);
    }
  }
  let messageAt = 0,
    seq = 0,
    pending = false,
    agents = [],
    moves = [],
    hour = 14,
    cycle = false,
    eco = false;
  const workerURL = URL.createObjectURL(
    new Blob([WORKER_SOURCE], { type: "text/javascript" }),
  );
  const worker = new Worker(workerURL);
  URL.revokeObjectURL(workerURL);
  function failure() {
    playing = false;
    pending = true;
    $("state").textContent = "Unavailable";
    say("Planner failed. Reload the lab in a browser that allows Web Workers.");
  }
  worker.onerror = failure;
  worker.onmessage = ({ data }) => {
    if (data.seq !== seq) return;
    if (data.error) {
      failure();
      return;
    }
    plans = data.plans;
    schedule = data.schedule;
    graph(data.bench);
    agents.forEach((a, i) => {
      a.path = schedule?.[i + 1] ?? [];
      a.index = 0;
    });
    pending = false;
    select();
  };

  const view = await createView($("view"), lab.world, (id) => {
    if (!editing || pending) return;
    say("");
    if (
      (patrol && crossing.includes(id)) ||
      agents.some((a) => a.id === id || a.goal === id) ||
      !lab.toggle(id)
    ) {
      say("Choose open ground away from the terminals and courier.");
      return;
    }
    compare();
  });
  function say(text) {
    $("status").textContent = text;
    messageAt = performance.now() + 2800;
  }
  function pressed(id, value) {
    $(id).setAttribute("aria-pressed", String(value));
  }
  function camera(mode) {
    view.cameraMode(mode);
    for (const key of ["orbit", "follow", "cinema"]) pressed(key, key === mode);
  }
  function edit(active) {
    editing = active;
    pressed("edit", active);
    pressed("quick", active);
    $("quick").textContent = active ? "Done editing" : "Place barriers";
    $("hint").textContent = active
      ? "Tap a walkable tile to block it. Tap a red barrier to reopen it."
      : "Drag to orbit. Pinch or scroll to zoom. Enable barriers to close or reopen a tile.";
  }
  function nextBridge() {
    return choice.path
      .slice(index + 1)
      .find(
        (id) =>
          lab.world.tiles[id].kind === "bridge" &&
          !agents.some((a) => a.id === id),
      );
  }
  $("bridge").onclick = () => {
    const id = nextBridge();
    if (id === undefined) return;
    lab.toggle(id);
    say("Bridge blocked. Route recalculated.");
    compare();
  };
  function update() {
    const final = complete();
    $("trafficStats").textContent =
      ticks +
      " ticks · " +
      waits +
      " vehicle waits · " +
      [lab.arrived, ...agents.map((a) => a.id === a.goal)].filter(Boolean)
        .length +
      "/" +
      (agents.length + 1) +
      " delivered";
    $("fleetinfo").textContent = agents.length
      ? "CA* · " +
        agents
          .map(
            (a, i) =>
              (i ? "Violet " : "Amber ") +
              (a.id === a.goal
                ? "arrived"
                : a.path.length
                  ? a.path.length - a.index - 1 + " left"
                  : "waiting"),
          )
          .join(" · ")
      : "";

    const stuck = !schedule;
    if (stuck || final) playing = false;
    $("run").disabled = stuck;
    $("step").disabled = stuck || final;
    $("run").textContent = final ? "Restart" : playing ? "Pause" : "Run";
    $("run").dataset.running = String(playing);
    $("state").textContent = stuck
      ? "No route"
      : final
        ? "Delivered"
        : playing
          ? "Moving"
          : showing
            ? "Exploring"
            : lab.moves
              ? "Paused"
              : "Ready";
    $("bridge").disabled = nextBridge() === undefined;
    $("meter").innerHTML =
      "<b>" +
      lab.moves +
      "</b> move" +
      (lab.moves === 1 ? "" : "s") +
      " &nbsp; · &nbsp; <b>" +
      lab.spent +
      "</b> spent &nbsp; · &nbsp; <b>" +
      lab.blocks.size +
      "</b> barrier" +
      (lab.blocks.size === 1 ? "" : "s");
    $("roadNote").textContent = stuck
      ? choice.cost === null
        ? "No route. Remove a barrier or use Clear all."
        : "No safe schedule. Try another planner, clear barriers or disable traffic."
      : heat
        ? "Occupancy · cyan 1 tick, amber 2–3, red 4+."
        : "Patrol crosses the east road. Heat shows time spent on each tile.";
    if (stuck) say($("roadNote").textContent);
  }
  function hideTrace() {
    showing = false;
    view.show([]);
    $("trace").textContent = "Replay search";
  }
  function select() {
    hideTrace();
    progress = 0;
    index = 0;
    const selected = $("algo").value;
    const plan = plans.find((r) => r.key === selected);
    choice = { ...plan, path: schedule?.[0] ?? [] };
    $("rows").innerHTML = plans
      .map(
        (r) =>
          '<tr class="' +
          (r === plan ? "active" : "") +
          '"><td>' +
          names[r.key] +
          "</td><td>" +
          (r.path.length ? r.path.length - 1 : "—") +
          "</td><td>" +
          (r.cost ?? "—") +
          "</td><td>" +
          r.order.length +
          "</td></tr>",
      )
      .join("");
    $("explain").textContent = lessons[selected];
    $("trace").disabled = !choice.order.length;
    view.route(plan.path, lab.blocks, lab.goal, agents);
    update();
  }
  function compare(reset = false, benchmark = false) {
    pending = true;
    for (const id of ["run", "step", "bridge", "trace"]) $(id).disabled = true;
    $("state").textContent = "Planning";
    worker.postMessage({
      selected: $("algo").value,
      goal: lab.goal,
      phase: patrol ? ticks : null,
      benchmark,
      seq: ++seq,
      reset,
      moves,
      blocks: [...lab.blocks],
      weather: lab.weather,
      biome: lab.biome,
      agents: agents.map(({ id, goal }) => ({ id, goal })),
    });
    moves = [];

    $("origin").textContent =
      "From move " +
      lab.moves +
      " · " +
      lab.weather +
      " weather. Expanded counts include repeated visits.";
    $("weather")
      .querySelectorAll("button")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.mode === lab.weather)),
      );
  }
  function reset() {
    lab = new Lab();
    playing = false;
    edit(false);
    camera("orbit");
    say("");
    agents = [];
    moves = [];
    progress = 0;
    index = 0;
    patrol = heat = false;
    ticks = waits = 0;
    history = new Map();
    record();
    view.heat(new Map());
    for (const id of ["fleet", "patrol", "heat"]) pressed(id, false);
    $("destination").value = String(lab.goal);
    $("biome").value = "alpine";
    document.querySelector("h1").textContent = "Alpine Valley";
    compare(true);
  }
  function step() {
    if (!schedule || complete()) return;
    if (index + 1 < choice.path.length) {
      const next = choice.path[++index];
      if (next === lab.position) waits++;
      else {
        lab.move(next);
        moves.push(next);
      }
    }
    for (const a of agents)
      if (a.index + 1 < a.path.length) {
        const next = a.path[++a.index];
        if (a.id === next) waits++;
        a.id = next;
      }
    ticks++;
    record();
    progress = 0;
    update();
    if (complete())
      say("Fleet finished · Lead " + lab.moves + " moves · Cost " + lab.spent);
  }
  $("run").onclick = () => {
    if (complete()) {
      reset();
      playing = true;
      return;
    }
    hideTrace();
    playing = !playing;
    update();
  };
  $("step").onclick = () => {
    playing = false;
    hideTrace();
    step();
  };
  $("reset").onclick = reset;
  $("clear").onclick = () => {
    lab.clear();
    say("");
    compare();
  };
  $("algo").onchange = () => compare();
  $("orbit").onclick = $("home").onclick = () => camera("orbit");
  $("follow").onclick = () => camera("follow");
  $("quick").onclick = $("edit").onclick = () => edit(!editing);
  $("weather").onclick = (e) => {
    const m = e.target.dataset.mode;
    if (m && m !== lab.weather) {
      lab.apply(m);
      compare();
    }
  };
  $("trace").onclick = () => {
    if (showing) {
      hideTrace();
      update();
      return;
    }
    playing = false;
    showing = true;
    trace = 0;
    $("trace").textContent = "Hide exploration";
    update();
  };
  $("cinema").onclick = () => camera("cinema");
  $("biome").onchange = () => {
    const b = $("biome").value;
    document.querySelector("h1").textContent = {
      alpine: "Alpine Valley",
      snow: "Snow Valley",
      desert: "Desert Canyon",
      tropical: "Palm Valley",
    }[b];
    lab.apply(lab.weather, b);
    compare();
  };
  $("time").oninput = () => {
    hour = +$("time").value;
    cycle = false;
    pressed("cycle", false);
  };
  $("cycle").onclick = () => {
    cycle = !cycle;
    pressed("cycle", cycle);
  };
  $("eco").onclick = () => {
    eco = !eco;
    view.quality(eco);
    pressed("eco", eco);
  };
  $("destination").onchange = () => {
    const goal = Number($("destination").value);
    if (lab.blocks.has(goal)) {
      $("destination").value = String(lab.goal);
      say("Clear the barrier on that destination first.");
      return;
    }
    lab.setGoal(goal);
    compare();
  };
  $("benchmark").onclick = () => compare(false, true);
  $("heat").onclick = () => {
    heat = !heat;
    pressed("heat", heat);
    view.heat(heat ? history : new Map());
    if (!pending) update();
  };
  $("patrol").onclick = () => {
    if (
      !patrol &&
      (crossing.some((id) => lab.blocks.has(id)) ||
        [lab.position, ...agents.map((a) => a.id)].includes(patrolAt(ticks)))
    ) {
      say("Patrol lane blocked or occupied. Clear it first.");
      return;
    }
    patrol = !patrol;
    pressed("patrol", patrol);
    compare();
  };
  $("fleet").onclick = () => {
    if (agents.length) agents = [];
    else {
      if (
        [332, 360, 821, 795].some(
          (id) =>
            lab.blocks.has(id) ||
            ([332, 360].includes(id) && lab.position === id),
        )
      ) {
        say("Clear barriers on the escort terminals first.");
        return;
      }
      agents = [
        { id: 332, goal: 821, path: [], index: 0 },
        { id: 360, goal: 795, path: [], index: 0 },
      ];
    }
    pressed("fleet", !!agents.length);
    compare();
  };
  let prev = performance.now(),
    stats = prev,
    frames = 0;

  function tick(now) {
    if (!choice || document.hidden) {
      prev = now;
      requestAnimationFrame(tick);
      return;
    }
    if (eco && now - prev < 32) {
      requestAnimationFrame(tick);
      return;
    }
    const dt = Math.min(0.12, (now - prev) / 1000);
    if (cycle) {
      hour = (hour + dt * 0.2) % 24;
      $("time").value = hour;
    }
    $("clock").textContent = [Math.floor(hour), Math.floor((hour % 1) * 60)]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
    frames++;
    if (now - stats >= 1000) {
      const heap = performance.memory?.usedJSHeapSize;
      $("perf").textContent =
        Math.round((frames * 1000) / (now - stats)) +
        " FPS · " +
        (heap ? Math.round(heap / 1048576) + " MiB JS · " : "") +
        view.memory().geometries +
        " geometries";
      frames = 0;
      stats = now;
    }
    prev = now;
    if (now > messageAt && $("status").textContent)
      $("status").textContent = "";
    if (playing && !pending) {
      // Share one clock, even when a vehicle brakes for a turn.
      const turning = [{ path: choice.path, index }, ...traffic()].some(
        ({ path, index: i }) => {
          const [a, b, c] = path.slice(i, i + 3);
          return c !== undefined && b - a !== c - b;
        },
      );
      progress += dt * (turning ? 2.8 : 4) * Number($("speed").value);
      while (progress >= 1 && playing) {
        const rest = progress - 1;
        step();
        progress = rest;
      }
    }
    if (!pending && showing && trace < choice.order.length) {
      trace += dt * Math.max(20, choice.order.length / 3);
      view.show([...new Set(choice.order.slice(0, Math.ceil(trace)))]);
    }
    view.frame(
      lab.position,
      pending ? lab.position : (choice.path[index + 1] ?? lab.position),
      progress,
      lab.weather,
      dt,
      traffic(),
      lab.biome,
      hour,
      choice.path,
      index,
    );
    requestAnimationFrame(tick);
  }
  reset();
  requestAnimationFrame(tick);
}
start().catch((error) => {
  console.error(error);
  $("state").textContent = "Unavailable";
  $("status").textContent =
    "Could not start the 3D view. Use a WebGL 2 browser with graphics acceleration.";
});
