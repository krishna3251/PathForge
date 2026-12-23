import { Grid } from "./grid.js";
import { generateWorld, World } from "./world.js";
import { search } from "./search.js";
export const biomes = ["alpine", "desert", "snow", "tropical"] as const;
export type Biome = (typeof biomes)[number];
export type Weather = "clear" | "rain" | "storm";
export interface Region extends World {
  biome: Biome;
  bridges: number[][];
}
function matrix(n: number, values: number[]) {
  return Array.from({ length: n }, (_, i) => values.slice(i * n, i * n + n));
}

export function region(size = 41, seed = 42, biome: Biome = "alpine"): Region {
  if (!biomes.includes(biome)) throw Error("Unknown biome");
  const w = generateWorld(size, seed);
  const { tiles, start, goal } = w;
  // Restore the river, then rank cross sections in two disjoint bands.
  for (const tile of tiles) {
    if (tile.kind === "bridge") {
      tile.kind = "water";
      tile.height = 0;
    }
    if (tile.kind === "road") tile.kind = "grass";
  }
  const crossings: {
    water: number[];
    banks: number[];
    score: number;
    y: number;
  }[] = [];
  for (let y = 2; y < size - 2; y++) {
    const water = [];
    for (let x = 0; x < size; x++)
      if (tiles[y * size + x].kind === "water") water.push(y * size + x);
    const banks = [water[0] - 1, water.at(-1)! + 1];
    const score =
      water.length * 4 +
      banks.reduce(
        (sum, i) =>
          sum + tiles[i].height + (tiles[i].kind === "forest" ? 2 : 0),
        0,
      );
    crossings.push({ water, banks, score, y });
  }
  const spans = [0.27, 0.75].map((center) => {
    const rank = (c: (typeof crossings)[number]) =>
      c.score + Math.abs(c.y - size * center) * 0.75;
    return crossings
      .filter((c) => Math.abs(c.y - size * center) < size * 0.18)
      .sort((a, b) => rank(a) - rank(b))[0];
  });
  const pave = (id: number) => {
    tiles[id] = { kind: "road", height: 1 };
  };
  for (const span of spans) {
    for (const id of span.water) tiles[id] = { kind: "bridge", height: 1 };
    span.banks.forEach(pave);
  }
  // Build both approaches on their own bank. Earthworks on steep terrain cost more.
  function road(a: number, b: number) {
    const prices = tiles.map(
      (t) =>
        ({ mountain: 24, forest: 6, grass: 3, water: 0, bridge: 0, road: 1 })[
          t.kind
        ],
    );
    const grid = new Grid(
      matrix(size, prices),
      tiles.map((t) => t.height),
      2,
    );
    const r = search(grid, a, b, "astar");
    if (!r.found) throw Error("Disconnected bank");
    r.path.forEach(pave);
  }
  pave(start);
  pave(goal);
  for (const span of spans) {
    road(start, span.banks[0]);
    road(goal, span.banks[1]);
  }
  // Street blocks grow along the two banks. Keep approach roads intact.
  for (const root of [start, goal]) {
    const side = root === start ? 1 : -1;
    for (let y = -Math.floor(size * 0.27); y <= Math.floor(size * 0.12); y++) {
      for (let x = -1; x <= Math.floor(size * 0.24); x++) {
        const id = root + y * size + x * side,
          t = tiles[id];
        if (["water", "bridge", "road"].includes(t.kind)) continue;
        if (x % 4 === 0 || y % 4 === 0) pave(id);
        else {
          const lot = (Math.imul(id ^ seed, 2654435761) >>> 0) % 10;
          tiles[id] = { kind: "grass", height: 1, building: lot < 7 };
        }
      }
    }
  }
  return { ...w, biome, uphill: 2, bridges: spans.map((s) => s.water) };
}

export function travelGrid(
  w: Region,
  weather: Weather,
  closed: ReadonlySet<number> = new Set(),
) {
  const [grass, forest] = {
    alpine: [2, 5],
    desert: [4, 3],
    snow: [5, 6],
    tropical: [2, 8],
  }[w.biome];
  const rain = weather === "clear" ? 0 : weather === "rain" ? 1 : 2;
  const prices = w.tiles.map((t, id) => {
    if (t.building || closed.has(id)) return 0;
    return {
      water: 0,
      mountain: 0,
      grass: grass + rain * 2,
      forest: forest + rain,
      road: 1 + rain,
      bridge: 1 + rain * 3,
    }[t.kind];
  });
  return new Grid(
    matrix(w.size, prices),
    w.tiles.map((t) => t.height),
    w.uphill,
  );
}
