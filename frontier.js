// Reusable min-heap for terrain and water path searches.
export function frontier() {
  const heap = [];
  function push(cell, priority) {
    let i = heap.length;
    while (i > 0) {
      let p = (i - 1) >> 1;
      if (heap[p].priority <= priority) break;
      heap[i] = heap[p];
      i = p;
    }
    heap[i] = { cell, priority };
  }
  function pop() {
    const first = heap[0],
      last = heap.pop();
    if (heap.length) {
      let i = 0;
      while (i * 2 + 1 < heap.length) {
        let j = i * 2 + 1;
        if (j + 1 < heap.length && heap[j + 1].priority < heap[j].priority) j++;
        if (heap[j].priority >= last.priority) break;
        heap[i] = heap[j];
        i = j;
      }
      heap[i] = last;
    }
    return first.cell;
  }
  return { heap, push, pop };
}
