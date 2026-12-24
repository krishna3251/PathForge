import { alpineWorld, gridFromWorld } from "./world.js";
import { DStarLite } from "./dstar.js";
import { algorithms, search } from "./search.js";
import { Grid } from "./grid.js";
import type { Biome, Weather } from "./region.js";

// This scene corresponds to the shipped Blender model. All planners share one grid.
export class Lab {
  readonly world = alpineWorld(33, 42, 2);
  private base = gridFromWorld(this.world);
  private grid = this.base;
  private agent = new DStarLite(this.base, this.world.start, this.world.goal);
  readonly blocks = new Set<number>();
  weather: Weather = "clear";
  biome: Biome = "alpine";
  spent = 0;
  moves = 0;
  goal = this.world.goal;
  setGoal(goal: number) {
    if (goal === this.goal) return;
    if (!this.grid.cost(goal)) throw Error("Blocked destination");
    this.agent = new DStarLite(this.grid, this.position, goal);
    this.goal = goal;
  }
  get roadGrid() {
    return this.grid;
  }
  get position() {
    return this.agent.position;
  }
  get arrived() {
    return this.position === this.goal;
  }
  canEdit(id: number) {
    return (
      !!this.base.cost(id) &&
      id !== this.position &&
      id !== this.goal &&
      id !== this.world.start
    );
  }
  toggle(id: number) {
    if (!this.canEdit(id)) return false;
    if (!this.blocks.delete(id)) this.blocks.add(id);
    this.apply(this.weather);
    return true;
  }
  clear() {
    this.blocks.clear();
    this.apply(this.weather);
  }
  apply(weather: Weather, biome: Biome = this.biome) {
    this.biome = biome;
    const [grass, forest] = {
      alpine: [2, 5],
      desert: [4, 3],
      snow: [5, 6],
      tropical: [2, 8],
    }[biome];
    const strength = { clear: 0, rain: 1, storm: 2 }[weather];
    const { tiles, size, uphill } = this.world;
    const rows = Array.from({ length: size }, (_, y) =>
      Array.from({ length: size }, (_, x) => {
        const id = y * size + x,
          base = this.base.cost(id);
        if (!base || this.blocks.has(id)) return 0;
        const charge = {
          grass: 2,
          forest: 1,
          road: 1,
          bridge: 3,
          mountain: 0,
          water: 0,
        };
        const entry =
          tiles[id].kind === "grass"
            ? grass
            : tiles[id].kind === "forest"
              ? forest
              : base;
        return entry + strength * charge[tiles[id].kind];
      }),
    );
    this.grid = new Grid(
      rows,
      tiles.map((t) => t.height),
      uphill,
    );
    this.agent.replace(this.grid);
    this.weather = weather;
  }
  dispatch(from: number, goal: number) {
    if (!this.grid.cost(from) || !this.grid.cost(goal)) return [];
    return search(this.grid, from, goal, "astar").path;
  }
  benchmark() {
    const rows = ["dstar", ...algorithms].map((key) => {
      const times: number[] = [];
      for (let i = 0; i < 6; i++) {
        const start = performance.now();
        if (key === "dstar")
          new DStarLite(this.grid, this.position, this.goal).plan();
        else
          search(
            this.grid,
            this.position,
            this.goal,
            key as (typeof algorithms)[number],
          );
        if (i) times.push(performance.now() - start);
      }
      return { key, ms: times.sort((a, b) => a - b)[2] };
    });
    return rows;
  }
  compare() {
    const order: number[] = [];
    const r = this.agent.plan((id) => order.push(id));
    const results = algorithms.map((key) => {
      const s = search(this.grid, this.position, this.goal, key);
      return { key, path: s.path, cost: s.pathCost, order: s.order };
    });
    if (r.cost !== results.find((s) => s.key === "dijkstra")!.cost)
      throw Error("Route mismatch");
    return [{ key: "dstar", path: r.path, cost: r.cost, order }, ...results];
  }
  move(to: number) {
    const cost = this.grid.stepCost(this.position, to);
    this.agent.move(to);
    this.spent += cost;
    this.moves++;
  }
}
