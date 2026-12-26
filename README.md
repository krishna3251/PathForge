# PathForge · v0.7.1 · Interactive driving lessons

[Open the lab](https://pathforge-one.vercel.app/) · [Traffic signals](https://pathforge-one.vercel.app/City.html) · [Pathfinding](https://pathforge-one.vercel.app/PathForge.html)

The lab opens paused. Pick an answer, watch the experiment, then change one condition. **Sandbox** opens the full simulation with route selection, road closures, dispatch, overtaking controls and a following-time slider.

### Four experiments

1. **Overtaking.** The SUV starts at 9.1 m/s and the truck at 2 m/s. Their centres are 15 metres apart. The driver estimates how long it will take to gain 15 metres plus clearance for both vehicles, then adds time to return. The first lane change happens while gaining ground. The projected distance is about 46 m with 48 m available. Try the faster truck and compare.
2. **Braking.** Change speed with the slider after answering. The bar illustrates ideal braking distance at constant deceleration, excluding reaction time. The road animation separately illustrates following a slower vehicle.
3. **Routing.** Close Circle–Market. A* adds travelled cost and estimated remaining distance. Its cost includes congestion and a penalty for entering the roundabout. Reopen the link and compare the mint paths.
4. **Priority.** Follow the walk phase at Market. Drivers wait for pedestrians and any committed vehicle to clear. An emergency vehicle can request a signal change during its approach.

### Profiles

Use the lab as a guest or sign in with Google on the production site. Neon Auth manages login. This app saves the IDs of completed lessons in browser storage separately for each profile. Guest answers do not transfer on login. Use the same browser and device to resume. Clearing site data removes the saved progress.

### Mechanics

[Driving rules](lab/driving.mjs) estimate speed advantage, rear traffic, return clearance and available road. A smooth fifth-degree curve moves a passing vehicle between lanes. The simulation limits normal acceleration changes, uses a separate stopping constraint, and adjusts speed with curve tightness. [Junction scheduling](lab/navigation.mjs) uses arrival order and emergency priority with amber transitions. This simplified model is for learning only. [Regression tests](tests/driving.test.mjs) cover the pass, speed comparison, following distance and signals.

### Autonomous Mobility

Drive a 12-vehicle simulation through nine junctions with a central roundabout. Follow the mint response SUV, switch between day and night, request a pedestrian crossing or dispatch the SUV to the hospital. Open **Living City** and **Alpine Valley** for the earlier experiments.

### First experiment

1. Click **Sandbox**, then **Reset**, then **Pause**. The lead SUV is driving from University toward Circle. Its destination is Market.
2. Click **Close next road**. The route from Circle to Market now goes through Gardens and Stadium. A* uses the existing minimum heap to explore the road graph, excluding the closed link in both directions.
3. Press **Run** and **Follow** to watch a pass and a merge. Cars already on a closed link finish that segment. When it empties a barrier marks it.
4. Request a pedestrian crossing. Once the junction clears, vehicles yield for five simulation seconds. Hospital dispatch can change a signal after the crossing and any vehicle already inside have cleared.

Each driver selects another destination after arrival. The simulation uses a dedicated passing lane under limited conditions, exclusive intersection reservations and a single vehicle at a time in the roundabout. A footprint overlap pauses the experiment. This is an educational model with scripted road events and simplified vehicle motion.

### Build V0.7.1

Run `npm ci`, `npm test` and `npm run lab` with Node.js 22 or 24. Open `web/index.html` or serve the three files under `web/` together. Vercel builds the same directory with [vercel.json](vercel.json). To rebuild the SUV mesh, run `blender -b --factory-startup --python-exit-code 1 -P blender/response.py` before building the lab.

[Navigation model](lab/navigation.mjs) · [Navigation tests](tests/navigation.test.mjs) · [Blender model source](blender/response.py)

## PathForge · v0.6 · The Living City

Run 4–64 cars, trucks and buses on two curved boulevards. Compare fixed and adaptive traffic signals at four junctions, then follow a vehicle through the Blender-generated district.

[Download the offline lab](https://github.com/krishna3251/PathForge/raw/refs/heads/main/examples/PathForge-v0.6.zip) · [City lesson and benchmark](docs/LivingCity.md) · [Valley traffic](docs/IntelligentTraffic.md) · [World controls](docs/LiveWorld.md)

![The Living City in the offline Three.js lab](examples/PathForge-v0.6.jpg)

Extract the ZIP and open **City.html** in a WebGL 2 browser. **PathForge.html** opens the Alpine Valley lab with seven pathfinding algorithms. No server or Blender installation is required to play. **City.blend** is the editable base district.

To build from source, use Node.js 22 or 24.

```sh
npm ci
npm test
npm run lab
```

Open `generated/City.html` or `generated/PathForge.html`. Run `node city-bench.mjs` to compare both signal policies over one simulated minute. The separate command-line experiments below support other maps.

## v0.3.2 · World Intelligence

A courier is seven moves into a delivery when its bridge closes. Follow the new route through a second crossing as rain changes travel costs.

![Alpine courier detouring north around the red barriers](examples/Journey-42.jpg)

[Video preview](examples/Journey-42.mp4) · [Animated Blender scene](examples/Journey-42.blend) · [D* Lite lesson and results](docs/Journey.md)

```sh
npm ci
npm run journey -- alpine 42 41
npm run replay -- --render --draft
```

Choose `alpine`, `desert`, `snow` or `tropical`, followed by seed and side length. The simulation works in Node.js 22 or 24. Blender on PATH is needed for the replay only. Open `generated/journey.blend` and press Space in camera view. The video preview samples one frame per grid step. The Blender timeline contains the full 24 fps motion.

## v0.3.1 · Alpine Valley

Find a route between two towns, change the cost of climbing, and see how the path changes in Blender.

![Alpine Valley with two towns, a winding river and a gold route crossing the northern timber bridge](examples/Alpine-42.jpg)

[Blender scene](examples/Alpine-42.blend) · [GLB model](examples/Alpine-42.glb) · [Terrain and elevation lesson](docs/Alpine.md)

## Build the detailed scene

Use Node.js 22 or 24. The last command requires Blender on PATH, tested with Blender 4.3.2.

```sh
npm ci
npm test
npm run alpine -- 42 33 5 2
npm run landscape -- --render --glb
```

Arguments are seed, side length, forest cost and uphill cost per level. Open `generated/alpine.blend` or view `generated/alpine.png`. Add `--draft` to the final command for a faster render. Run `npm run landscape` by itself for only the editable scene.

## Original v0.3 valley

[Editable Blender scene](examples/Valley-42.blend) · [Terrain lesson](docs/World.md) · [Search lesson](docs/DSA.md)

## Build the valley

With Node.js 22 or 24, run the first two commands. The third uses Blender on PATH to save a scene, a render and a GLB for a future web viewer.

```sh
npm ci
npm run world -- 42 33 5
npm run blender -- --render --glb
```

Outputs go to `generated/`. Try changing the final 5 to 1 to make forests cheaper. Run Blender again to see the new path.

## First experiment

Use Node.js 22 or 24 from the repository root.

```sh
npm ci
npm test
npm run demo
```

The goal is two steps to the right. Entering the middle square costs nine. Would you cross it or walk around?

| Search | Steps | Cost | What it prioritizes |
| --- | ---: | ---: | --- |
| BFS | 2 | 10 | Fewest steps |
| Bidirectional BFS | 2 | 10 | Fewest steps, searching from both ends |
| Greedy Best-First | 2 | 10 | Estimated distance remaining |
| DFS | 4 | 4 | Most recently discovered node |
| Dijkstra | 4 | 4 | Lowest cost so far |
| A* | 4 | 4 | Cost so far plus estimated distance |

DFS happens to find the cheapest route here. Only Dijkstra and A* guarantee minimum cost on this grid model.

## Try a maze

```sh
npm run demo -- astar 42 21
npm run demo -- bidirectional 42 21 --trace
npm run bench -- 301 42
```

The demo accepts an algorithm, seed, odd side length and optional trace flag. Choose from `bfs`, `dfs`, `greedy`, `astar`, `dijkstra` and `bidirectional`. Seeds range from 0 to 4294967295 and sizes from 3 to 1001. Start small when printing traces.

The benchmark takes side length then seed. It reports median search time over five runs after one warm-up per algorithm. Timing includes exploration recording and path reconstruction. Maze creation and terminal output are excluded. Compare expanded nodes on the same maze before drawing conclusions from machine-dependent timings.

[Study the algorithms](docs/DSA.md) · [Read the engine](packages/algorithm-core/src) · [Automated checks](tests) · [MIT license](LICENSE)
