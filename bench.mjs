import { algorithms, search } from "./dist/search.js";
import { maze } from "./dist/maze.js";
const size = Number(process.argv[2] ?? 201),
  seed = Number(process.argv[3] ?? 42);
const grid = maze(size, seed);
const run = (a) => search(grid, 0, size * size - 1, a);
const times = new Map(algorithms.map((a) => [a, []]));
for (const a of algorithms) run(a);
for (let round = 0; round < 5; round++)
  for (const a of algorithms) times.get(a).push(run(a).executionTimeMs);
console.log({
  size,
  seed,
  node: process.version,
  platform: process.platform,
  arch: process.arch,
});
console.table(
  algorithms.map((algorithm) => {
    const r = run(algorithm);
    return {
      algorithm,
      expanded: r.order.length,
      steps: r.pathLength,
      medianMs: +times
        .get(algorithm)
        .sort((a, b) => a - b)[2]
        .toFixed(3),
    };
  }),
);
