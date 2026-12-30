export interface OutlineMetrics {
  cellW: number;
  cellH: number;
  axis: number;
  axisY: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** Outer edge of a set of map squares, as an SVG path in overlay pixels. */
export function outlineSquares(covered: Set<string>, metrics: OutlineMetrics): string {
  if (!covered.size) {
    return '';
  }
  const outside = new Set<string>();
  const stack: Array<[number, number]> = [];
  const visit = (x: number, y: number): void => {
    if (x < metrics.minX - 1 || y < metrics.minY - 1 || x > metrics.maxX + 1 || y > metrics.maxY + 1) {
      return;
    }
    const key = `${x},${y}`;
    if (outside.has(key) || covered.has(key)) {
      return;
    }
    outside.add(key);
    stack.push([x, y]);
  };
  for (let x = metrics.minX - 1; x <= metrics.maxX + 1; x += 1) {
    visit(x, metrics.minY - 1);
    visit(x, metrics.maxY + 1);
  }
  for (let y = metrics.minY; y <= metrics.maxY; y += 1) {
    visit(metrics.minX - 1, y);
    visit(metrics.maxX + 1, y);
  }
  while (stack.length) {
    const [x, y] = stack.pop()!;
    visit(x - 1, y);
    visit(x + 1, y);
    visit(x, y - 1);
    visit(x, y + 1);
  }
  const isOuter = (x: number, y: number): boolean =>
    x < metrics.minX || y < metrics.minY || x > metrics.maxX || y > metrics.maxY || outside.has(`${x},${y}`);
  const px = (x: number): number => metrics.axis + (x - metrics.minX) * metrics.cellW;
  const py = (y: number): number => metrics.axisY + (y - metrics.minY) * metrics.cellH;
  const horizontal = new Map<number, Array<[number, number]>>();
  const vertical = new Map<number, Array<[number, number]>>();
  const addSpan = (bucket: Map<number, Array<[number, number]>>, fixed: number, start: number, end: number): void => {
    const spans = bucket.get(fixed) ?? [];
    spans.push([start, end]);
    bucket.set(fixed, spans);
  };
  for (const key of covered) {
    const [x, y] = key.split(',').map(Number);
    if (isOuter(x, y - 1)) {
      addSpan(horizontal, py(y), px(x), px(x + 1));
    }
    if (isOuter(x, y + 1)) {
      addSpan(horizontal, py(y + 1), px(x), px(x + 1));
    }
    if (isOuter(x - 1, y)) {
      addSpan(vertical, px(x), py(y), py(y + 1));
    }
    if (isOuter(x + 1, y)) {
      addSpan(vertical, px(x + 1), py(y), py(y + 1));
    }
  }
  const merge = (spans: Array<[number, number]>): Array<[number, number]> => {
    spans.sort((left, right) => left[0] - right[0]);
    const merged: Array<[number, number]> = [];
    for (const [start, end] of spans) {
      const last = merged.at(-1);
      if (last && last[1] === start) {
        last[1] = end;
      } else {
        merged.push([start, end]);
      }
    }
    return merged;
  };
  const parts: string[] = [];
  for (const [y, spans] of horizontal) {
    for (const [x1, x2] of merge(spans)) {
      parts.push(`M ${x1} ${y} L ${x2} ${y}`);
    }
  }
  for (const [x, spans] of vertical) {
    for (const [y1, y2] of merge(spans)) {
      parts.push(`M ${x} ${y1} L ${x} ${y2}`);
    }
  }
  return parts.join(' ');
}
