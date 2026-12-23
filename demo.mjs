import { Grid } from "./dist/grid.js";
import { algorithms, search } from "./dist/search.js";
import { maze } from "./dist/maze.js";
const [name = "astar", seed, size = "21", flag] = process.argv.slice(2);
const grid =
  seed === undefined
    ? new Grid([
        [1, 9, 1],
        [1, 1, 1],
      ])
    : maze(Number(size), Number(seed));
const goal = seed === undefined ? 2 : grid.width * grid.height - 1;
const result = search(
  grid,
  0,
  goal,
  name,
  flag === "--trace" ? (e) => console.log(JSON.stringify(e)) : undefined,
);
const path = new Set(result.path),
  visited = new Set(result.order);
console.log(
  name,
  " S start  G goal  # wall  * route  . explored  digits = entry costs",
);
for (let y = 0; y < grid.height; y++) {
  let line = "";
  for (let x = 0; x < grid.width; x++) {
    const i = y * grid.width + x;
    line +=
      i === 0
        ? "S"
        : i === goal
          ? "G"
          : !grid.cost(i)
            ? "#"
            : path.has(i)
              ? "*"
              : grid.cost(i) > 1
                ? grid.cost(i)
                : visited.has(i)
                  ? "."
                  : " ";
  }
  console.log(line);
}
console.table(
  algorithms.map((algorithm) => {
    const r = search(grid, 0, goal, algorithm);
    return {
      algorithm,
      steps: r.pathLength,
      cost: r.pathCost,
      expanded: r.order.length,
    };
  }),
);
if (seed === undefined)
  console.log("Try a maze with npm run demo -- astar 42 21");
