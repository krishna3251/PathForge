# Lesson 7 · How a rover knows when to wait

[Download v0.5](https://github.com/krishna3251/PathForge/raw/refs/heads/main/examples/PathForge-v0.5.zip), extract the ZIP and open **PathForge.html** in a WebGL 2 browser that supports workers. If you are on a phone, open the file in a browser and scroll below the map for traffic settings.

## 1. Reproduce the crossing

Start with **Reset**, **D* Lite**, **Southeast · Village**, clear weather and Alpine terrain. Turn on **Fleet**, **Patrol** and **Heatmap**. Allow planning to finish before you press **Run**. Select **Follow** for a closer view.

A tick is one opportunity for all vehicles to act. Each rover can move to a neighbour or stay put. Press **Step** to advance exactly one tick.

| Vehicle | Moves | Wait ticks | Arrival tick |
| --- | ---: | ---: | ---: |
| Teal lead | 62 | 3 | 65 |
| Amber | 49 | 2 | 51 |
| Violet | 43 | 0 | 43 |

At tick 36 the lead reaches tile 350. The blue patrol crosses the next tile, 351, at tick 37. The lead stays still on ticks 37, 38 and 39. It enters on tick 40. The first wait avoids the patrol, the second leaves clearance, and the third avoids the recently occupied tile penalty.

The counter ends at **65 ticks, 5 vehicle waits, 3/3 delivered**. The three rovers share a clock. Adding up their individual travel times would count simultaneous movement several times. The footer records only the lead's completed moves and terrain charges.

## 2. Add time to the graph

A regular search asks whether tile 351 is reachable. A traffic search asks whether it can be reached at a particular tick. This turns one tile into many possible states, such as (351, 37) and (351, 40).

In [traffic.ts](../packages/algorithm-core/src/traffic.ts), the patrol has a repeating ten-tick route. The lead keeps the route selected in the algorithm menu and can insert waits. Amber then plans around the patrol and lead. Violet plans around all three. Each planned path acts as a table of reservations indexed by tick.

- Reject a move if another vehicle occupies the destination or is just leaving it.
- Reject a move if another vehicle enters the tile being vacated. This also prevents head-on swaps.
- Keep each final parking space reserved. Other vehicles may continue after the first delivery.

The search has a time horizon and a limit of 120,000 discovered states per vehicle. Fixed priority can miss a solution that needs a different order. If no safe schedule is found, the simulation stops. Try another lead algorithm, reopen a bridge or switch off the patrol.

## 3. Understand congestion

A* ranks options by the cost already incurred plus an estimate of what remains. A reverse Dijkstra search from each escort's goal computes that estimate using terrain costs. For an uphill edge, the planner uses the price in the original travel direction.

A wait costs one scheduling point. Entering a tile occupied two ticks ago adds two scheduling points. These preferences let the planner choose between waiting and taking a detour. Scheduling points are separate from the terrain charges in the footer.

**Heatmap** shows recorded occupancy, including parked vehicles and the patrol. Cyan means one sample, amber means two or three, and red means four or more. The lead's starting tile is sampled on reset. A red tile can be a busy crossing or simply a parking spot.

## 4. Try another destination

Reset, enable **Fleet** and choose **Northwest · Mill**. The lead has a short trip. Watch Amber and Violet finish their deliveries independently. You can retarget the lead during playback. The planner resumes from completed tiles and retains the travel cost already paid. The two escort destinations are fixed and marked in their own colours.

## 5. Connect planning to animation

[vehicle.js](../lab/vehicle.js) eases away from a stop and slows before the next wait. A small quadratic curve rounds a right-angle corner. Steering looks ahead, wheels turn with distance and the brake lights brighten when slowing or stopped. The vehicles share a simulation clock so their reserved times stay aligned. This is grid-based motion with visual smoothing. It does not simulate tyre grip or physical impacts.

## 6. Compare performance

Scroll to **Benchmark planners**. The worker performs one warm-up and five fresh runs per algorithm. Each bar shows the median search time on the current grid. A result below the browser's timer resolution is labelled accordingly. Timings depend on your device. The chart excludes traffic coordination and rendering.

The route table compares the lead's seven spatial plans before traffic waits. D* Lite can reuse earlier work in live play, while the benchmark starts fresh. This explains why a live search can expand zero nodes and still have a measurable benchmark time.

To rebuild with Node.js 22 or 24, run `npm ci`, `npm test` and `npm run lab`. See [traffic tests](../tests/traffic.test.mjs) for the collision checks.
