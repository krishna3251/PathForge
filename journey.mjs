import { mission } from "./dist/mission.js";
import { region, travelGrid } from "./dist/region.js";
import { mkdirSync, writeFileSync } from "node:fs";
const [biome = "alpine", seed = "42", size = "41"] = process.argv.slice(2);
const w = region(Number(size), Number(seed), biome);
const simulation = mission(w);
const grid = travelGrid(w, "clear");
const { path, cost } = simulation.events[0];
const data = {
  ...w,
  tiles: w.tiles.map((t, i) => ({ ...t, cost: grid.cost(i) })),
  path,
  cost,
  simulation,
};
mkdirSync("generated", { recursive: true });
writeFileSync("generated/journey.json", JSON.stringify(data) + "\n");
console.table(
  simulation.events.map(
    ({ event, step, position, cost, expanded, referenceExpanded }) => ({
      event,
      step,
      position,
      remainingCost: cost,
      dStarLite: expanded,
      dijkstra: referenceExpanded,
    }),
  ),
);
console.log(
  "Arrived",
  biome,
  seed,
  simulation.trail.length - 1,
  "moves, total cost",
  simulation.total,
);
