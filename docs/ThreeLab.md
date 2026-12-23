# Lesson 5 · A live 3D route

[Download the lab](../examples/PathForge-v0.4.zip), extract it and open PathForge.html in a WebGL 2 browser. Use a full browser if your phone's file preview cannot run JavaScript. The model, library and simulation are embedded. You can disconnect from the internet after downloading.

## First experiment

1. Leave the courier at the start. With clear weather, D* Lite plans 62 moves costing 62. BFS takes 30 moves costing 73. The roads make the long trip cheaper.
2. Press **Close next bridge**. This blocks one crossing tile on the selected route. D* Lite now takes 30 moves costing 72. Its detour still saves one point compared with BFS.
3. Press the button again to break the other crossing. The courier stops. **Clear all** reopens the roads without resetting the trip. Press **Run** to resume.
4. Choose **Follow** and switch weather while moving. Rain increases movement prices and adds particles. Speed changes playback only. New plans start at the last completed tile.
5. Choose **Place barriers** to toggle any eligible walkable cell. The start, goal, courier, buildings, water and mountains are protected. Drag to orbit, pinch or scroll to zoom. The home icon restores the overview.

## Read the comparison

Each table row is a plan from the position and weather shown beneath the table. Steps and cost are predictions for that snapshot. The footer counts completed moves and actual charges. A new map change updates the comparison. Selecting another algorithm during a trip replans from the current tile.

**Replay search** animates the expansion order of the selected search. Repeated visits count in the table but occupy the same blue square. An incremental repair can reuse all its work and expand zero nodes. Replay is disabled for an empty trace. **Step** advances one courier move, not one search expansion.

## Follow the code

1. [Lab](../packages/algorithm-core/src/lab.ts) creates the same 33 × 33 Alpine Valley as the bundled Blender model. Zero entry cost closes a cell. Weather changes entry prices while uphill penalties remain directional.
2. [D* Lite](../packages/algorithm-core/src/dstar.ts) keeps its previous estimates. Six other solvers calculate fresh plans. Dijkstra checks the incremental result. Expanded counts measure work in the search loop and exclude map comparisons, rendering and verification.
3. [The renderer](../lab/view.js) loads the GLB, discards the baked route, groups identical geometry and material pairs into instanced draws, and overlays a new gold curve. The courier moves between discrete grid positions. The curve illustrates the route, not continuous vehicle physics.
4. [Picking](../lab/picking.mjs) converts canvas-relative taps to camera coordinates. The center is (0, 0), the top-left is (-1, 1). A ray through the terrain identifies the cell. Bridge picking falls back to the deck plane.
5. [The controller](../lab/app.js) connects controls, playback and comparisons. [The build script](../lab/build.mjs) embeds the GLB and bundles the code into one HTML file.

## Rebuild

Use Node 22 or 24 in the repository root.

```sh
npm ci
npm test
npm run lab
```

Open generated/PathForge.html. The live viewer uses one fixed map. The four-biome journey generator and Blender replays are separate commands. Large scenes and worker-based searches are outside this version.
