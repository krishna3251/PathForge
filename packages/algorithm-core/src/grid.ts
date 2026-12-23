/** Positive integers are movement costs; zero is a wall. */
export class Grid {
  readonly width: number;
  readonly height: number;
  private readonly cells: number[][];
  constructor(rows: readonly (readonly number[])[]) {
    this.height = rows.length;
    this.width = rows[0]?.length ?? 0;
    if (
      !this.width ||
      rows.some(
        (r) =>
          r.length !== this.width ||
          r.some((v) => !Number.isSafeInteger(v) || v < 0),
      )
    )
      throw new Error("Invalid grid");
    this.cells = rows.map((r) => [...r]);
  }
  cost(id: number): number {
    if (!Number.isInteger(id) || id < 0 || id >= this.width * this.height)
      return 0;
    return this.cells[Math.floor(id / this.width)][id % this.width];
  }
  neighbors(id: number): number[] {
    if (!this.cost(id)) return [];
    const x = id % this.width,
      y = Math.floor(id / this.width);
    return [
      [x + 1, y],
      [x, y + 1],
      [x - 1, y],
      [x, y - 1],
    ]
      .filter(([a, b]) => a >= 0 && a < this.width && b >= 0 && b < this.height)
      .map(([a, b]) => b * this.width + a)
      .filter((n) => this.cost(n) > 0);
  }
  heuristic(a: number, b: number): number {
    return (
      Math.abs((a % this.width) - (b % this.width)) +
      Math.abs(Math.floor(a / this.width) - Math.floor(b / this.width))
    );
  }
}
