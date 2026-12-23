# Lesson 4 · When the bridge closes

Open [Journey 42](../examples/Journey-42.blend) in Blender 4.3.2. Switch to camera view with Numpad 0 and press Space. The teal courier travels from the mint flag to the red flag. Gold marks the current plan. Red barriers mark a closed crossing. Timeline markers let you jump to each decision.

## 1. Build a region

```sh
npm ci
npm run journey -- alpine 42 41
npm run replay -- --render --draft
```

Choose alpine, snow, tropical or desert, a seed from 0 through 4294967295 and a size from 17 through 129. Start with 41. Larger maps take more Blender memory. The first command installs the locked compiler. The second uses Node.js 22 or 24 to create generated/journey.json. The last requires Blender on PATH and creates generated/journey.blend and a preview at the closure. Omit both flags to skip rendering. Generated outputs are replaced on subsequent runs.

[Region generation](../packages/algorithm-core/src/region.ts) ranks river rows by span width, bank elevation, vegetation and distance from two preferred crossing zones. A* plans the approach roads on each bank. The construction model favors existing roads, charges for excavation and prohibits paving water. Two city grids grow around the terminals. The default map contains 119 buildings.

Biomes share the same underlying valley. They change vegetation, colors and travel prices. Clear grass and forest cost 2 and 5 for alpine, 4 and 3 for desert, 5 and 6 for snow, and 2 and 8 for tropical. Rain adds 1 on roads and forest, 2 on grass and 3 on bridge tiles. These are illustrative costs. Climbing still costs 2 per positive level. A closed tile cannot be entered.

## 2. Read the courier's log

| Event | Frame | Moves already made | Remaining cost | D* Lite expansions | Fresh Dijkstra expansions |
| --- | ---: | ---: | ---: | ---: | ---: |
| Dispatch | 1 | 0 | 42 | 112 | 475 |
| Bridge closes | 43 | 7 | 63 | 407 | 662 |
| Rain begins | 133 | 22 | 102 | 994 | 722 |
| Road reopens | 241 | 40 | 30 | 121 | 375 |
| Arrival | 421 | 70 | 0 | — | — |

The table is for alpine seed 42, size 41. Each row estimates the rest of the trip under the conditions at that instant. Do not add those estimates. Summing the 70 actual step charges gives 94. Movement advances one cell every six frames. Cost affects decisions, not playback speed.

## 3. Learn D* Lite

Think of each junction as having a sign with the estimated cost to the destination. When a bridge closes, some signs become wrong. D* Lite keeps the useful signs and repairs the ones needed for the next route.

1. Start at the goal with cost zero. Other nodes begin at infinity.
2. Store two values per node. The saved estimate is called g. The one-step estimate rhs is the best price of moving to a neighbor plus that neighbor's saved estimate.
3. Put nodes with mismatched values in a min-heap. Resolve ties by the smaller cost estimate. The Manhattan heuristic guides work toward the current agent position.
4. When the agent moves, adjust the priority offset km. On a map update, inspect changed outgoing edges and refresh the affected nodes. Always price a move in the travel direction because uphill and downhill differ.
5. Propagate repairs until the current position is consistent and no queued priority can improve its answer. Follow the least-cost successors. An unreachable goal returns an empty route and null cost.

[Read the planner](../packages/algorithm-core/src/dstar.ts) and [the scripted mission](../packages/algorithm-core/src/mission.ts). The planner scans the grid to detect edge changes. The mission runs a fresh Dijkstra check at each decision to verify cost. Expansion counts exclude scanning and do not measure elapsed time. A widespread weather change can require more repair work than restarting.

## 4. Try an experiment

Try seed 3 at size 41. The total charges are 110 in alpine, 113 in desert, 118 in snow and 110 in tropical. Seed 42 travels on paved roads and bridges, so all four cost 94. Compare the closure step and actual total. Open the exported JSON and inspect simulation.events for individual plans, simulation.trail for the journey and simulation.charges for the price paid per move. Top-level path and cost describe dispatch only.

Blender plays back the decisions calculated in TypeScript. Rain dims the sun. The demonstration uses one agent and scheduled events. It does not run the solver interactively inside Blender. The test suite also closes both bridges and verifies recovery after they reopen.
