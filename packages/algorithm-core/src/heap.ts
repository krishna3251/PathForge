export class MinHeap<T> {
  private items: { value: T; priority: number }[] = [];
  get size() {
    return this.items.length;
  }
  push(value: T, priority: number) {
    const a = this.items;
    let i = a.length;
    a.push({ value, priority });
    while (i > 0) {
      const p = Math.floor((i - 1) / 2);
      if (a[p].priority <= a[i].priority) break;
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
          if (k < a.length && a[k].priority < a[j].priority) j = k;
        if (j === i) break;
        [a[i], a[j]] = [a[j], a[i]];
        i = j;
      }
    }
    return root.value;
  }
}
