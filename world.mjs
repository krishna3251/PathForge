import { alpineWorld, generateWorld, gridFromWorld } from "./dist/world.js";
import { search } from "./dist/search.js";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const alpine = process.argv[2] === "--alpine";
const [seed = "42", size = "33", forest, climb = "2"] = process.argv.slice(
  alpine ? 3 : 2,
);
const world = seed.endsWith(".json")
  ? JSON.parse(readFileSync(seed, "utf8"))
  : alpine
    ? alpineWorld(Number(size), Number(seed), Number(climb))
    : generateWorld(Number(size), Number(seed));
const forestCost = Number(
  seed.endsWith(".json")
    ? (process.argv[alpine ? 4 : 3] ?? world.forestCost ?? 5)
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
  tiles: world.tiles.map(({ kind, height, building }, id) => ({
    building,
    kind,
    height,
    cost: grid.cost(id),
  })),
  path: route.path,
  stepCosts: route.path
    .slice(1)
    .map((id, k) => grid.stepCost(route.path[k], id)),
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
