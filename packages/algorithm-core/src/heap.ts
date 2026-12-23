export class MinHeap<T, P = number> {
  constructor(
    private readonly less: (a: P, b: P) => boolean = (a, b) => a < b,
  ) {}
  peek() {
    return this.items[0]?.value;
  }
  private items: { value: T; priority: P }[] = [];
  get size() {
    return this.items.length;
  }
  push(value: T, priority: P) {
    const a = this.items;
    let i = a.length;
    a.push({ value, priority });
    while (i > 0) {
      const p = Math.floor((i - 1) / 2);
      if (!this.less(a[i].priority, a[p].priority)) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop(): T | undefined {
    const a = this.items;
    if (!a.length) return undefined;
    const root = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      while (true) {
        let j = i;
        for (const k of [2 * i + 1, 2 * i + 2])
          if (k < a.length && this.less(a[k].priority, a[j].priority)) j = k;
        if (j === i) break;
        [a[i], a[j]] = [a[j], a[i]];
        i = j;
      }
    }
    return root.value;
  }
}
