# PathForge · v0.2

Compare six pathfinding algorithms on the same map. Run the TypeScript engine in a terminal today. A future Three.js viewer will use its search events to animate routes through Blender environments.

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
