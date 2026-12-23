import { Lab } from "../dist/lab.js";

// Process mutations in order even if a newer UI request supersedes their output.
// Recording each completed move preserves D* Lite's moving-start state.
export function planner() {
  let lab;
  return ({ reset, moves, blocks, weather, biome, agents }) => {
    if (reset || !lab) lab = new Lab();
    for (const id of moves) lab.move(id);
    lab.blocks.clear();
    for (const id of blocks) lab.blocks.add(id);
    lab.apply(weather, biome);
    return {
      plans: lab.compare(),
      paths: agents.map(({ id, goal }) => lab.dispatch(id, goal)),
    };
  };
}
