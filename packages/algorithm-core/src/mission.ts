import { DStarLite } from "./dstar.js";
import { Region, Weather, travelGrid } from "./region.js";
import { search } from "./search.js";

// Events are triggered by movement, so every map gets a real detour.
export function mission(w: Region) {
  const { start, goal, bridges, tiles } = w;
  let weather: Weather = "clear";
  const closed = new Set<number>();
  let grid = travelGrid(w, weather, closed);
  const agent = new DStarLite(grid, start, goal);
  const trail = [start],
    charges: number[] = [];
  function snapshot(event: string) {
    const plan = agent.plan();
    const reference = search(grid, agent.position, goal, "dijkstra");
    if (plan.cost !== reference.pathCost)
      throw Error("Route verification failed");
    return {
      ...plan,
      event,
      weather,
      closed: [...closed],
      step: trail.length - 1,
      position: agent.position,
      referenceExpanded: reference.order.length,
    };
  }
  const events = [snapshot("Dispatch")];
  function move(count: number) {
    const plan = events.at(-1)!;
    for (const next of plan.path.slice(1, count + 1)) {
      charges.push(grid.stepCost(agent.position, next));
      agent.move(next);
      trail.push(next);
    }
  }
  function change(name: string, condition: Weather) {
    weather = condition;
    grid = travelGrid(w, condition, closed);
    agent.replace(grid);
    events.push(snapshot(name));
  }
  const first = events[0];
  const crossing = first.path.findIndex((id) => tiles[id].kind === "bridge");
  if (crossing < 1) throw Error("Expected river crossing");
  move(Math.floor(crossing / 2));
  const blocked = bridges.find((span) => span.includes(first.path[crossing]))!;
  blocked.forEach((id) => closed.add(id));
  change("Bridge closed", "clear");
  const detour = events.at(-1)!;
  const alternate = detour.path.findIndex((id) => tiles[id].kind === "bridge");
  if (alternate < 1) throw Error("No alternate crossing");
  move(Math.floor(alternate / 2));
  change("Rain begins", "rain");
  const wet = events.at(-1)!;
  const lastBridge = wet.path.reduce(
    (end, id, k) => (tiles[id].kind === "bridge" ? k : end),
    -1,
  );
  if (lastBridge < 0) throw Error("No crossing in rain");
  move(lastBridge + 1);
  closed.clear();
  change("Roads reopen", "clear");
  move(Infinity);
  if (agent.position !== goal) throw Error("Agent did not arrive");
  return { events, trail, charges, total: charges.reduce((a, b) => a + b, 0) };
}
