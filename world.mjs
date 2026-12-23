import { generateWorld, gridFromWorld } from "./dist/world.js";
import { search } from "./dist/search.js";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const [seed = "42", size = "33", forest] = process.argv.slice(2);
const world = seed.endsWith(".json")
  ? JSON.parse(readFileSync(seed, "utf8"))
  : generateWorld(Number(size), Number(seed));
const forestCost = Number(
  seed.endsWith(".json")
    ? (process.argv[3] ?? world.forestCost ?? 5)
    : (forest ?? 5),
);
const grid = gridFromWorld(world, { forest: forestCost });
const { start, goal } = world;
const route = search(grid, start, goal, "astar");
const check = search(grid, start, goal, "dijkstra");
if (!route.found || route.pathCost !== check.pathCost)
  throw Error("No verified route");
const data = {
  ...world,
  tiles: world.tiles.map(({ kind, height }, id) => ({
    kind,
    height,
    cost: grid.cost(id),
  })),
  path: route.path,
  cost: route.pathCost,
  forestCost,
};
mkdirSync("generated", { recursive: true });
writeFileSync("generated/world.json", JSON.stringify(data) + "\n");
console.table(
  ["bfs", "dijkstra", "astar"].map((algorithm) => {
    const r = search(grid, start, goal, algorithm);
    return {
      algorithm,
      steps: r.pathLength,
      cost: r.pathCost,
      expanded: r.order.length,
    };
  }),
);
console.log(
  "generated/world.json",
  world.seed,
  world.size,
  "forest cost",
  data.forestCost,
);
