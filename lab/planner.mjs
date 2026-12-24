import { coordinate } from "../dist/traffic.js";
import { Lab } from "../dist/lab.js";

// Process mutations in order even if a newer UI request supersedes their output.
// Recording each completed move preserves D* Lite's moving-start state.
export function planner() {
  let lab;
  return ({
    reset,
    moves,
    blocks,
    weather,
    biome,
    agents,
    selected,
    goal,
    phase = null,
    benchmark,
  }) => {
    if (reset || !lab) lab = new Lab();
    for (const id of moves) lab.move(id);
    lab.blocks.clear();
    for (const id of blocks) lab.blocks.add(id);
    lab.apply(weather, biome);
    lab.setGoal(goal ?? lab.world.goal);
    const plans = lab.compare();
    if (selected) {
      const lead = plans.find((p) => p.key === selected).path;
      const schedule = coordinate(lab.roadGrid, lead, agents, phase);
      return { plans, schedule, bench: benchmark ? lab.benchmark() : null };
    }
    return {
      plans,
      paths: agents.map(({ id, goal }) => lab.dispatch(id, goal)),
    };
  };
}
