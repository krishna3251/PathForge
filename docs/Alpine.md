# Lesson 3 · A short climb or a long walk?

## 1. Read the map

Open [Alpine 42](../examples/Alpine-42.blend) in Blender. Use Numpad 0 to look through the camera and F12 to render. The mint flag is the start and the red flag is the goal. The gold line shows the A* route. Hide the Path object in the Outliner to examine the streets underneath.

Seed 42 has two small towns and 44 buildings. The generator starts from the original terrain, extends streets inward from both terminals, and uses seeded noise to leave some plots empty. Buildings block movement. Existing roads, bridges and water are preserved. See [world.ts](../packages/algorithm-core/src/world.ts).

## 2. Charge for the climb

Suppose you are standing on level 1. Your next grass tile is on level 3. Grass costs 2, and climbing each level adds 2. The move costs 2 + 2 × (3 − 1) = 6. Moving back to grass on level 1 costs only 2.

This makes movement directional. A cell's entry cost alone cannot tell the full story. [Grid.stepCost](../packages/algorithm-core/src/grid.ts) now knows both the departure and arrival IDs.

```ts
const rise = Math.max(0, height[to] - height[from])
const price = entryCost[to] + uphill * rise
```

The search uses this price both when comparing candidate routes and when summing the final path. A* still uses Manhattan distance. One move changes that distance by at most one, and each legal move costs at least one. Adding a nonnegative climbing fee keeps the estimate valid. BFS still minimizes steps.

## 3. Repeat the experiment

Use the same seed and change only the last argument.

```sh
npm run alpine -- 2 33 5 2
npm run alpine -- 2 33 5 6
```

| Uphill price | A* steps | Total rise | Base cost | Final cost |
| ---: | ---: | ---: | ---: | ---: |
| 2 | 34 | 3 | 51 | 57 |
| 6 | 62 | 0 | 62 | 62 |

At the higher rate, the original route would cost 51 + 6 × 3 = 69. The longer road saves seven points. Try predicting the result for a rate of 3 before running it.

The seed ranges from 0 to 4294967295, size from 17 to 129, and prices are integers from 0 to 1000000. Forest cost 0 closes forest cells. Uphill cost 0 removes the climb penalty. Save a copy of generated/world.json between experiments if you need both. Import a saved map with `npm run alpine -- saved.json`. Imported maps retain their height rules and lots.

## 4. Turn the grid into a landscape

[landscape.py](../blender/landscape.py) verifies endpoints, legal moves and step costs, then converts each grid column to X, each row to negative Y, and elevation to Z. It interpolates between tile centers, adds rocky ridges and selects snow by height and steepness. Road shoulders are leveled to keep the surface clear. Quadratic curves soften bends. Timber decks have individual planks, posts and rails.

The solver still makes four-direction moves. Smooth curves and rock detail illustrate the grid. Prices use integer tile heights, independent of fine visual detail.

## 5. Reuse assets and light the scene

Conifers, broadleaf trees and houses share Blender meshes. Each object can still have its own position, rotation and scale. Edit a linked mesh to change its copies or make it single-user first to edit one house. The reference GLB has 639 mesh nodes sharing 16 meshes. Shared meshes reduce geometry duplication. A future viewer may still need GPU instancing to reduce draw calls.

Warm sunlight, cool ambient light and a depth-based mist pass create the rendered preview. GLB contains static geometry, materials and route metadata, without Blender's compositor or the studio floor. A web viewer must supply lighting. The Path object stores node_ids, step_costs and cost.

## 6. Check the result

Run `npm test` for grid, search, town generation and JSON round-trip tests. Blender is a separate local check. Run `npm run landscape -- --render --glb` after each world change. This replaces the requested files under generated. Keep personal edits elsewhere. For the original terrain and renderer use `npm run world` followed by `npm run blender`.
