import { Grid } from "./grid.js";

export const costs = {
  water: 0,
  mountain: 0,
  forest: 5,
  grass: 2,
  road: 1,
  bridge: 1,
};
type Kind = keyof typeof costs;
type Tile = { building?: boolean; kind: Kind; height: number };
export interface World {
  version: 1;
  uphill?: number;
  seed: number;
  size: number;
  tiles: Tile[];
  start: number;
  goal: number;
}

function validate(size: number, seed: number) {
  if (!Number.isInteger(size) || size < 17 || size > 129)
    throw Error("Size must be an integer from 17 to 129");
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw Error("Expected unsigned 32-bit seed");
}

// Interpolate nearby random values so adjacent tiles tend to belong to the same biome.
function noise(x: number, y: number, seed: number) {
  function sample(i: number, j: number) {
    let v = seed ^ Math.imul(i, 374761393) ^ Math.imul(j, 668265263);
    v = Math.imul(v ^ (v >>> 13), 1274126177);
    return ((v ^ (v >>> 16)) >>> 0) / 2 ** 32;
  }
  const i = Math.floor(x),
    j = Math.floor(y);
  const mix = (a: number, b: number, t: number) =>
    a + (b - a) * t * t * (3 - 2 * t);
  const row = (k: number) => mix(sample(i, k), sample(i + 1, k), x - i);
  return mix(row(j), row(j + 1), y - j);
}

export function generateWorld(size = 33, seed = 42): World {
  validate(size, seed);
  const tiles: Tile[] = [];
  const river = (y: number) =>
    Math.floor(size * (0.35 + 0.3 * noise(0, (y * 4) / size, seed ^ 341)));
  const radius = Math.max(1, Math.floor(size / 32));
  const upper = Math.floor(size * 0.32),
    lower = Math.floor(size * 0.74);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size;
      const h =
        0.72 * noise(u * 5, v * 5, seed) + 0.28 * noise(u * 12, v * 12, seed);
      const woods = noise(u * 9, v * 9, seed ^ 173) > 0.54;
      const bank = Math.abs(x - river(y)) - radius;
      if (bank <= 0) tiles.push({ kind: "water", height: 0 });
      else if (h > 0.63 && bank > 1)
        tiles.push({
          kind: "mountain",
          height: 4 + Math.floor((h - 0.63) * 26),
        });
      else
        tiles.push({
          kind: woods ? "forest" : "grass",
          height: 1 + Math.floor(h * 3),
        });
    }
  }
  // Carve one guaranteed route. The lower bridge provides a possible shortcut.
  function pave(x: number, y: number) {
    const id = y * size + x;
    const bridge = Math.abs(x - river(y)) <= radius;
    tiles[id] = { kind: bridge ? "bridge" : "road", height: 1 };
  }
  const left = 2,
    right = size - 3;
  let last = upper;
  for (let x = left; x <= right; x++) {
    const edge = Math.min(x - left, right - x);
    const bend = Math.min(edge, Math.max(0, Math.floor(size * 0.28) - edge));
    const y =
      upper + Math.round(bend * (noise((x * 6) / size, 2, seed ^ 752) * 2 - 1));
    for (let j = Math.min(last, y); j <= Math.max(last, y); j++) pave(x, j);
    last = y;
  }
  for (let y = upper; y <= lower; y++) {
    pave(left, y);
    pave(right, y);
  }
  for (let x = river(lower) - radius - 1; x <= river(lower) + radius + 1; x++)
    pave(x, lower);
  return {
    version: 1,
    size,
    seed,
    tiles,
    start: lower * size + left,
    goal: lower * size + right,
  };
}

export function gridFromWorld(
  world: World,
  overrides: Partial<Record<Kind, number>> = {},
) {
  const { size, seed, tiles, start, goal } = world;
  validate(size, seed);
  if (
    world.version !== 1 ||
    !Array.isArray(tiles) ||
    tiles.length !== size * size
  )
    throw Error("Invalid world");
  const weights = { ...costs, ...overrides };
  for (const v of Object.values(weights))
    if (!Number.isInteger(v) || v < 0 || v > 1000000)
      throw Error("Invalid weight");
  const rows = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      const t = tiles[y * size + x];
      if (
        !t ||
        typeof t.kind !== "string" ||
        !Object.hasOwn(costs, t.kind) ||
        !Number.isInteger(t.height) ||
        t.height < 0 ||
        t.height > 16
      )
        throw Error("Invalid tile");
      if (
        t.building !== undefined &&
        (typeof t.building !== "boolean" || t.kind !== "grass")
      )
        throw Error("Invalid building lot");
      return t.building ? 0 : weights[t.kind];
    }),
  );
  const grid = new Grid(
    rows,
    tiles.map((t) => t.height),
    world.uphill,
  );
  if (!grid.cost(start) || !grid.cost(goal)) throw Error("Blocked endpoint");
  return grid;
}

// Keep v0.3 seeds intact. Grow street grids inward from the two existing terminals.
export function alpineWorld(size = 33, seed = 42, uphill = 2): World {
  const w = generateWorld(size, seed);
  w.uphill = uphill;
  const depth = Math.min(9, Math.floor(size * 0.19));
  const rows = Math.min(8, Math.floor(size * 0.16));
  for (const terminal of [w.start, w.goal]) {
    const inward = terminal === w.start ? 1 : -1;
    for (let dy = -rows; dy <= Math.min(2, rows); dy++) {
      for (let dx = 1; dx <= depth; dx++) {
        const id = terminal + inward * dx + dy * size;
        const tile = w.tiles[id];
        if (!tile || ["water", "bridge", "road"].includes(tile.kind)) continue;
        if (dy % 3 === 0 || dx % 4 === 0)
          w.tiles[id] = { kind: "road", height: 1 };
        else
          w.tiles[id] = {
            kind: "grass",
            height: 1,
            building: noise(dx * 3, dy * 4, seed ^ terminal) > 0.22,
          };
      }
    }
  }
  return w;
}
