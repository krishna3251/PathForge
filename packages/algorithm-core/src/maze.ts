import { Grid } from "./grid.js";
import { Stack } from "./frontier.js";

// Iterative randomized backtracking. Rooms are two cells apart.
export function maze(size: number, seed: number) {
  if (!Number.isInteger(size) || size < 3 || size > 1001 || size % 2 === 0)
    throw new Error("Expected odd size from 3 to 1001");
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new Error("Expected unsigned 32-bit seed");
  let state = seed;
  function random() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 2 ** 32;
  }
  const cells = Array.from({ length: size }, () => Array<number>(size).fill(0));
  const stack = new Stack<[number, number]>();
  cells[0][0] = 1;
  stack.push([0, 0]);
  while (stack.size) {
    const [x, y] = stack.pop()!;
    const choices = [
      [x + 2, y],
      [x - 2, y],
      [x, y + 2],
      [x, y - 2],
    ].filter(([a, b]) => cells[b]?.[a] === 0);
    if (!choices.length) continue;
    const [a, b] = choices[Math.floor(random() * choices.length)];
    cells[b][a] = cells[(b + y) / 2][(a + x) / 2] = 1;
    stack.push([x, y]);
    stack.push([a, b]);
  }
  return new Grid(cells);
}
