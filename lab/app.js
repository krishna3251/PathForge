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
    agents.forEach((a, i) => {
      a.path = data.paths[i];
      a.index = 0;
    });
    pending = false;
    select();
  };

  const view = await createView($("view"), lab.world, (id) => {
    if (!editing || pending) return;
    say("");
    if (agents.some((a) => a.id === id || a.goal === id) || !lab.toggle(id)) {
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
    $("fleetinfo").textContent = agents.length
      ? "A* escorts · " +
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

    const stuck = choice.cost === null;
    if (stuck || lab.arrived) playing = false;
    $("run").disabled = stuck;
    $("step").disabled = stuck || lab.arrived;
    $("run").textContent = lab.arrived ? "Restart" : playing ? "Pause" : "Run";
    $("run").dataset.running = String(playing);
    $("state").textContent = stuck
      ? "No route"
      : lab.arrived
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
    if (stuck) say("No route. Remove a barrier or use Clear all.");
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
    choice = plans.find((r) => r.key === selected);
    $("rows").innerHTML = plans
      .map(
        (r) =>
          '<tr class="' +
          (r === choice ? "active" : "") +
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
    view.route(choice.path, lab.blocks);
    update();
  }
  function compare(reset = false) {
    pending = true;
    for (const id of ["run", "step", "bridge", "trace"]) $(id).disabled = true;
    $("state").textContent = "Planning";
    worker.postMessage({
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
    pressed("fleet", false);
    $("biome").value = "alpine";
    document.querySelector("h1").textContent = "Alpine Valley";
    compare(true);
  }
  function step() {
    if (index + 1 >= choice.path.length) return;
    lab.move(choice.path[++index]);
    moves.push(lab.position);
    for (const agent of agents)
      if (agent.index + 1 < agent.path.length)
        agent.id = agent.path[++agent.index];
    progress = 0;
    update();
    if (lab.arrived)
      say("Delivered in " + lab.moves + " moves · Cost " + lab.spent);
  }
  $("run").onclick = () => {
    if (lab.arrived) {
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
  $("algo").onchange = () =>
    pending || (lab.moves && index) ? compare() : select();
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
  $("fleet").onclick = () => {
    if (agents.length) agents = [];
    else {
      if (
        [332, 360, lab.world.start, lab.world.goal].some((id) =>
          lab.blocks.has(id),
        )
      ) {
        say("Clear barriers on the escort terminals first.");
        return;
      }
      agents = [
        { id: 332, goal: lab.world.goal, path: [], index: 0 },
        { id: 360, goal: lab.world.start, path: [], index: 0 },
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
      progress += dt * 4 * Number($("speed").value);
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
      agents,
      lab.biome,
      hour,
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
