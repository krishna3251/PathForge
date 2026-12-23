# Lesson 6 · Why the shortest route can cost more

Download [PathForge v0.4.1](https://github.com/krishna3251/PathForge/raw/refs/heads/main/examples/PathForge-v0.4.1.zip), extract it and open **PathForge.html** in a WebGL 2 browser with Web Workers enabled.

## 1. Make a prediction

Imagine two routes to college. One takes a paved road around a field. The other cuts straight through the grass. If the field fills with snow, which route becomes harder?

1. Press **Reset** and select **D* Lite**. Keep the weather clear.
2. Press **Step** once. You have paid one point. The comparison still describes the original plan.
3. Switch the biome to **Snow**. Read the new comparison from move 1.
4. Switch back to **Alpine**. This gives you the same starting tile in both conditions.

| Remaining cost after one move | Alpine | Snow |
| --- | ---: | ---: |
| BFS | 76 | 105 |
| D* Lite | 61 | 61 |

BFS checks nearby tiles first, one layer at a time. It minimizes the number of moves. D* Lite minimizes the sum of movement costs and can reuse previous work when the map changes. The road stays cheap. The footer retains the point already spent. Dijkstra independently checks the minimum cost on each comparison.

## 2. Turn a landscape into a graph

The Blender model supplies the scenery. The simulation uses a matching 33 × 33 grid. A walkable tile is a node and a legal move to a neighbour is an edge. Its weight includes the price of entering that terrain, weather and any uphill charge. A barrier removes the tile from the available routes.

All four biomes share the valley layout. These are the base entry prices in [Lab.apply](../packages/algorithm-core/src/lab.ts).

| Biome | Grass | Forest |
| --- | ---: | ---: |
| Alpine | 2 | 5 |
| Desert | 4 | 3 |
| Tropical | 2 | 8 |
| Snow | 5 | 6 |

## 3. Replan a fleet

Press **Reset**, **Fleet**, then **Close next bridge**. Watch the amber and violet counters. Each escort uses A* to plan from its own position. A* ranks a tile by the cost to reach it plus an estimate of the distance left. The main comparison follows the lead vehicle only.

Close the second bridge and try **Clear all**. Press **Run** to resume. Escorts share the lead vehicle's playback clock and stop when it stops. They can occupy the same tile. Collision avoidance is outside this version.

## 4. Keep drawing during planning

[The app](../lab/app.js) sends completed moves and the current map settings to a [Web Worker](../lab/worker.js), a separate JavaScript thread. [The planner](../lab/planner.mjs) applies moves before changing prices so the search starts on the correct tile. Requests run in order. Only the latest answer updates the screen if you switch settings quickly. Driving waits for that answer while the camera and water can keep moving.

## 5. Look closely

- **Follow** zooms toward the [rover](../lab/vehicle.js). Wheel rotation follows distance travelled. Steering and camera motion ease toward their targets using elapsed frame time.
- **Cinema** orbits the valley. **Cycle** advances time. Drag the clock slider to hold a particular hour. Light changes are visual. Weather and terrain affect the calculation.
- [The environment](../lab/environment.js) renders a reflected view into a small texture. Ripples distort that image. A vertex shader shifts foliage with stronger wind during storms.
- **Eco** skips the reflection pass, limits pixel density and targets at most about 30 frames per second. Compare the FPS display on your own device. The JS heap figure appears only on supporting browsers. The geometry count measures objects tracked by the renderer, not GPU memory in bytes.

Run `npm ci`, `npm test` and `npm run lab` to rebuild from source. The [regression tests](../tests/lab-view.test.mjs) reproduce the snow experiment and check fleet routes, closures, reopening and resets.
