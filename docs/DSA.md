# Lesson 1: The Brain
Grid converts row and column to a numeric node ID: row * width + column.
Zero is a wall; positive integer values are entry costs. Neighbors are computed on demand in four directions.
BFS uses an array with a head index as a FIFO queue; DFS uses an array as a LIFO stack.
Dijkstra uses a binary min-heap and relaxes cumulative entry costs.
A* adds Manhattan distance to the cumulative cost. Each move costs at least one, so this heuristic is consistent.
A Map stores parents for path reconstruction; a Set tracks expanded nodes.
BFS and DFS take O(V+E) time; heap-based searches with duplicate entries take O((V+E) log(V+E)) time.
Run npm install, npm test, and npm run demo with Node.js 22.
The returned exploration order is a trace, not yet a streaming event system. Execution time includes tracing and is not a rigorous benchmark.
