/** Positive integers are movement costs; zero is a wall. */
export class Grid {
  readonly width: number;
  readonly height: number;
  private readonly cells: number[][];
  private readonly elevations?: readonly number[];
  constructor(
    rows: readonly (readonly number[])[],
    elevations?: readonly number[],
    readonly uphill = 0,
  ) {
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
    if (
      !Number.isInteger(uphill) ||
      uphill < 0 ||
      uphill > 1000000 ||
      (elevations &&
        (elevations.length !== this.width * this.height ||
          Array.from(elevations).some(
            (v) => !Number.isInteger(v) || v < 0 || v > 16,
          )))
    )
      throw Error("Invalid elevation settings");
    this.elevations = elevations?.slice();
    this.cells = rows.map((r) => [...r]);
  }
  cost(id: number): number {
    if (!Number.isInteger(id) || id < 0 || id >= this.width * this.height)
      return 0;
    return this.cells[Math.floor(id / this.width)][id % this.width];
  }
  // Only the climb is charged. Reversing an edge can change its price.
  stepCost(from: number, to: number): number {
    const base = this.cost(to);
    if (!base || !this.cost(from)) return 0;
    const h = this.elevations;
    return base + (h ? this.uphill * Math.max(0, h[to] - h[from]) : 0);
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
