# Lesson 2 · Why take the long road?

Open [Valley 42](../examples/Valley-42.blend) in Blender 4.3 or run the example below. In Blender, press Numpad 0 for camera view and F12 for a render. The aqua flag marks the start. Follow the yellow A* path to the red flag. There are two bridges. Why cross the river so far north?

## 1. Make one reproducible world

Use Node.js 22 or 24. Run these commands in the project root.

```sh
npm ci
npm run world -- 42 33 5
```

The numbers mean seed, width in tiles and forest entry cost. A seed is a repeatable starting value. Use an integer from 0 through 4294967295 and a square size from 17 through 129. The default 33 by 33 map contains 1,089 tiles.

In [world.ts](../packages/algorithm-core/src/world.ts), imagine placing random heights at widely spaced points. Smoothly interpolating between the four surrounding points gives a value for every tile. Mixing a broad pattern with a finer one creates valleys with small ridges. A separate pattern places patches of trees. A winding center line defines the river.

The generator carves a connected road and a bridge through it, then opens another crossing farther south. It guarantees a way through. It leaves the choice of route to the solver.

## 2. Turn geography into a graph

Each cell gets ID `row * size + column`. The existing Grid checks up to four neighbors. Zero means blocked. Road and bridge cost 1 per step, grass costs 2 and forest costs 5. Mountains and water are blocked. The starting cell is free. Heights affect the model visually. The engine currently charges by terrain type, with no slope penalty.

For seed 42, BFS minimizes steps and takes 30 at cost 88. A* takes 60 at cost 62. Dijkstra independently computes the same cost without using the distance estimate. The CLI checks agreement before writing the result. All algorithms share the same grid and search infrastructure.

## 3. Change one variable

```sh
npm run world -- generated/world.json 1
```

This imports the same terrain and changes forest cost to 1. A* now takes 32 steps for 41 points. Try 0 to close the forest entirely. When importing, the CLI reads terrain kinds, heights, seed, size and endpoints, then recalculates costs and route. Saved per-tile costs and paths are derived data. Copy the JSON elsewhere first if you want to keep both runs.

## 4. Build the model

Install Blender with its executable on PATH. Tested with Blender 4.3.2. Restore the original example and generate all outputs.

```sh
npm run world -- 42 33 5
npm run blender -- --render --glb
```

The [Python script](../blender/terrain.py) runs in a fresh background process. It validates each step and its cost. It maps columns to Blender X, rows to negative Y and height to Z. Each tile spans one unit. It groups geometry by material to avoid thousands of separate objects. Trees along the path are suppressed so the route remains visible.

The generated directory holds world.json, world.blend, optional world.png and optional world.glb. Each run replaces the requested outputs. Save edits separately. Omit both optional flags to build only the scene. GLB needs Blender's glTF exporter. The Path mesh stores node_ids and cost for later use by a viewer. This export is a static scene.

## 5. Check your work

Run `npm test`. Tests cover repeatability, invalid inputs, a changed forest cost and 25 seed/size combinations. CI tests the TypeScript engine and CLI. Blender runs separately. Search and generation are separate so the desktop renderer never needs to choose a route.
