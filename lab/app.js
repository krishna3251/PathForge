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
  let messageAt = 0;
  const view = await createView($("view"), lab.world, (id) => {
    if (!editing) return;
    say("");
    if (!lab.toggle(id)) {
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
  function camera(follow) {
    view.cameraMode(follow);
    pressed("orbit", !follow);
    pressed("follow", follow);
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
      .find((id) => lab.world.tiles[id].kind === "bridge");
  }
  $("bridge").onclick = () => {
    const id = nextBridge();
    if (id === undefined) return;
    lab.toggle(id);
    say("Bridge blocked. Route recalculated.");
    compare();
  };
  function update() {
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
  function compare() {
    plans = lab.compare();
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
    select();
  }
  function reset() {
    lab = new Lab();
    playing = false;
    edit(false);
    camera(false);
    say("");
    compare();
  }
  function step() {
    if (index + 1 >= choice.path.length) return;
    lab.move(choice.path[++index]);
    progress = 0;
    update();
    if (lab.arrived)
      say("Delivered in " + lab.moves + " moves · Cost " + lab.spent);
  }
  $("run").onclick = () => {
    if (lab.arrived) reset();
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
  $("algo").onchange = () => (lab.moves && index ? compare() : select());
  $("orbit").onclick = $("home").onclick = () => camera(false);
  $("follow").onclick = () => camera(true);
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
  let prev = performance.now();
  function tick(now) {
    const dt = Math.min(0.12, (now - prev) / 1000);
    prev = now;
    if (now > messageAt && $("status").textContent)
      $("status").textContent = "";
    if (playing) {
      progress += dt * 4 * Number($("speed").value);
      while (progress >= 1 && playing) {
        const rest = progress - 1;
        step();
        progress = rest;
      }
    }
    if (showing && trace < choice.order.length) {
      trace += dt * Math.max(20, choice.order.length / 3);
      view.show([...new Set(choice.order.slice(0, Math.ceil(trace)))]);
    }
    view.frame(
      lab.position,
      choice.path[index + 1] ?? lab.position,
      progress,
      lab.weather,
      dt,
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
