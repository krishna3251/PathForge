# From grid to route

## 1. Number the squares

In `[[1,9,1],[1,1,1]]`, the top row has IDs 0, 1 and 2. The bottom row has 3, 4 and 5. Compute an ID with `row * width + column`. Zero in the matrix means a wall. Positive integers charge a cost when you enter a square. Starting is free. Keep cumulative costs and priorities within JavaScript's safe integer range.

The grid calculates neighbors on demand. Only horizontal and vertical movement is allowed. That makes Manhattan distance a lower bound on cost, since every move costs at least one.

## 2. Decide who goes next

A frontier holds squares waiting for a turn. BFS uses a queue, so older discoveries go first. DFS uses a stack, so the newest discovery goes first. Bidirectional BFS alternates complete distance layers from opposite ends until the two searches meet. A meeting square can be discovered without being expanded.

The other algorithms use a binary min-heap. On the demo map, moving right costs 9 with 1 step left. Moving down costs 1 with at least 3 steps left. Greedy compares 1 against 3 and goes right. A* compares 10 against 4 and goes down. Dijkstra compares 9 against 1 and also goes down.

If a cheaper route reaches a waiting node, weighted searches update its parent and insert a fresh priority. A set lets us skip stale entries after expansion. The parent map lets us walk backward from the goal and reverse the chain to recover the route.

## 3. Inspect a trace

After building, run this in an ES module from the project root.

```js
import { Grid } from './dist/grid.js'
import { search } from './dist/search.js'
const events = []
const result = search(new Grid([[1,9,1],[1,1,1]]), 0, 2, 'astar', e => events.push(e))
console.log(result.path, events)
```

The optional callback runs synchronously. Discover assigns a first parent, improve replaces it, expand selects a node for processing, and path emits the final route in order. The side field identifies which end is searching. An unreachable goal gives an empty path and null cost and length.

## 4. Measure the work

With V cells and at most four neighbors per cell, queue and stack searches take O(V) time. Heap searches need at most O(V log V) time. Working memory is O(V). Saving events or printing them adds overhead.

The maze generator uses a stack to carve passages to unvisited rooms and backtrack at dead ends. The same size and seed reproduce the layout. Each new room has one connection to the existing tree, so every pair has exactly one simple route. Use a maze to compare exploration, and a weighted grid with loops to compare route choices.

The tests independently relax edges on every wall layout of a 4 by 3 grid with fixed corners. They check each returned route and compare optimal steps or cost where guaranteed.
