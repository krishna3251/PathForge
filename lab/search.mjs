import { links, names, edge, nodes } from "./navigation.mjs";
import { MinHeap } from "../dist/heap.js";

// The same road graph as GPS, with one adjustable edge cost. Keep each
// snapshot immutable so learners can rewind without rerunning the simulation.
export function trace(method, delay = 0) {
  const start = 3,
    goal = 5,
    weighted = method === "Dijkstra" || method === "A*";
  const frames = [],
    seen = new Set(),
    route = new Map([[start, [start]]]),
    costs = new Map([[start, 0]]);
  const heap = new MinHeap(),
    queue = [],
    pending = new Map();
  function add(u, cost) {
    const rank =
      cost + (method === "A*" ? nodes[u].distanceTo(nodes[goal]) : 0);
    if (weighted) heap.push(u, rank);
    else if (method === "DFS") queue.unshift(u);
    else queue.push(u);
    pending.set(u, rank);
  }
  add(start, 0);
  while (pending.size) {
    const u = weighted ? heap.pop() : queue.shift();
    if (seen.has(u)) continue;
    seen.add(u);
    pending.delete(u);
    if (u !== goal)
      for (const v of method === "DFS" ? [...links[u]].reverse() : links[u]) {
        const g = costs.get(u) + 84 + (edge(u, v) === 45 ? delay : 0);
        if (
          seen.has(v) ||
          (weighted ? g >= (costs.get(v) ?? Infinity) : pending.has(v))
        )
          continue;
        costs.set(v, g);
        route.set(v, [...route.get(u), v]);
        add(v, g);
      }
    frames.push({
      current: u,
      visited: [...seen],
      path: route.get(u),
      cost: costs.get(u),
      pending: weighted
        ? [...pending.keys()].sort((a, b) => pending.get(a) - pending.get(b))
        : [...queue],
    });
    if (u === goal) break;
  }
  return frames;
}
export const graphLessons = [
  {
    name: "BFS",
    question: "Which junction comes next?",
    intro:
      "Start at University. A queue serves the first item added. After Museum, will BFS check Circle, already waiting, or Station, just added?",
    options: ["Circle", "Station"],
    answer: 0,
    hint: "Imagine a line at the ticket counter. A newcomer joins at the back.",
    explain:
      "Breadth-first search visits nearby junctions first. With equal road costs it finds a route with the fewest roads.",
    compare: "Compare with DFS",
    alternate: "DFS",
    other:
      "DFS puts the latest choice on top. Step through both searches and compare visit 3.",
  },
  {
    name: "DFS",
    question: "Go deeper or move across?",
    intro:
      "Depth-first search uses a stack. At Museum, Station goes on top of Circle. Which one comes off first?",
    options: ["Circle", "Station"],
    answer: 1,
    hint: "Think of a pile of plates. You take the top one.",
    explain:
      "DFS follows one branch before trying another. Here it reaches Market in four roads even though a two-road path exists.",
    compare: "Compare with BFS",
    alternate: "BFS",
    other:
      "BFS uses the queue to find the two-road path. Watch how many places it visits first.",
  },
  {
    name: "Dijkstra",
    delay: 210,
    question: "Is the shorter route cheaper?",
    intro:
      "Every road costs 84 points. The last road from Circle to Market costs an extra 210. Compare two roads plus the delay with four clear roads.",
    options: ["Take the detour", "Go via Circle"],
    answer: 0,
    hint: "Add 84 + 84 + 210. Compare with 4 × 84.",
    explain:
      "Dijkstra’s priority queue picks the lowest cost so far. Four clear roads cost 336, less than 378 via Circle.",
    compare: "Remove the delay",
    alternate: "Dijkstra",
    other:
      "With the penalty gone, two roads cost just 168. Try adjusting the delay to change the winning path.",
  },
  {
    name: "A* vs Dijkstra",
    method: "A*",
    question: "Which direction looks promising?",
    intro:
      "From University, Museum and Circle both cost 84. A* also estimates the remaining straight-line distance to Market. Which looks closer?",
    options: ["Museum", "Circle"],
    answer: 1,
    hint: "Circle is directly between the start and the goal.",
    explain:
      "A* ranks each option by cost so far plus estimated cost left. Here it checks just three junctions. Dijkstra uses cost so far alone.",
    compare: "Run Dijkstra instead",
    alternate: "Dijkstra",
    other:
      "Same trip and price, different visit order. Compare how many junctions each search checks.",
  },
];
const $ = (id) => document.getElementById(id);
export function graphDemo(scene) {
  let method, step, frames;
  function draw() {
    const f = frames[step],
      done = step === frames.length - 1;
    scene().search = f;
    const xy = (i) => [50 + (i % 3) * 110, 20 + Math.floor(i / 3) * 68];
    let svg = "";
    links.forEach((ns, i) =>
      ns.forEach((j) => {
        if (i > j) return;
        const [x, y] = xy(i),
          [a, b] = xy(j);
        const active = f.path.some(
          (v, k) => k && edge(v, f.path[k - 1]) === edge(i, j),
        );
        const delay = i === 4 && j === 5 && +$("cost").value;
        svg +=
          '<path d="M' +
          x +
          " " +
          y +
          "L" +
          a +
          " " +
          b +
          '" stroke="' +
          (active ? "#78ffda" : delay ? "#ffaa59" : "#334e61") +
          '" stroke-width="' +
          (active ? 5 : 3) +
          '"/>';
      }),
    );
    names.forEach((name, i) => {
      const [x, y] = xy(i);
      svg +=
        '<g transform="translate(' +
        x +
        " " +
        y +
        ')"><circle r="10" fill="' +
        (i === f.current
          ? "#ffc371"
          : f.visited.includes(i)
            ? "#80efd7"
            : f.pending.includes(i)
              ? "#81baff"
              : "#344957") +
        '"/><text y="4" font-weight="bold" fill="#091723">' +
        (f.visited.indexOf(i) + 1 || "") +
        '</text><text y="26" fill="#e1eff8" stroke="#091723" stroke-width="5" paint-order="stroke">' +
        name +
        "</text></g>";
    });
    $("graph").innerHTML = svg;
    $("which").textContent =
      method + " · " + (step + 1) + " / " + frames.length;
    $("trace").textContent = done
      ? f.path.map((i) => names[i]).join(" → ") + " · " + f.cost + " points"
      : names[f.current] +
        " · " +
        f.cost +
        " points. " +
        (method === "DFS"
          ? "Stack"
          : method === "BFS"
            ? "Queue"
            : "Priority queue") +
        " next → " +
        names[frames[step + 1].current];
    $("back").disabled = !step;
    $("forward").disabled = done;
    $("end").textContent = done ? "Restart" : "Finish";
    $("penalty").textContent = "+" + $("cost").value;
  }
  function start() {
    frames = trace(method, +$("cost").value);
    step = 0;
    draw();
  }
  $("back").onclick = () => {
    if (step > 0) step--;
    draw();
  };
  $("forward").onclick = () => {
    if (step < frames.length - 1) step++;
    draw();
  };
  $("end").onclick = () => {
    step = step === frames.length - 1 ? 0 : frames.length - 1;
    draw();
  };
  $("cost").oninput = start;
  return (l, compare = false) => {
    method = compare ? l.alternate : l.method || l.name;
    $("cost").value = compare ? 0 : l.delay || 0;
    $("weight").hidden = method !== "Dijkstra" && method !== "A*";
    start();
  };
}
