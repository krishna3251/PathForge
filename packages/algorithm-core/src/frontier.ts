export class Queue<T> {
  private values: T[] = [];
  private head = 0;
  get size() {
    return this.values.length - this.head;
  }
  push(value: T) {
    this.values.push(value);
  }
  pop() {
    if (!this.size) return undefined;
    const value = this.values[this.head++];
    if (this.head >= 1024 && this.head * 2 >= this.values.length) {
      this.values = this.values.slice(this.head);
      this.head = 0;
    }
    return value;
  }
}

export class Stack<T> {
  private values: T[] = [];
  get size() {
    return this.values.length;
  }
  push(value: T) {
    this.values.push(value);
  }
  pop() {
    return this.values.pop();
  }
}
