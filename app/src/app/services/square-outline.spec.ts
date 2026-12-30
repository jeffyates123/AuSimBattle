import { outlineSquares } from './square-outline';

describe('outlineSquares', () => {
  const metrics = { cellW: 10, cellH: 10, axis: 0, axisY: 0, minX: 1, maxX: 3, minY: 1, maxY: 3 };

  it('draws the outer edge of one square', () => {
    const path = outlineSquares(new Set(['2,2']), metrics);
    expect(path).toContain('M 10 10 L 20 10');
    expect(path).toContain('M 10 20 L 20 20');
    expect(path).toContain('M 10 10 L 10 20');
    expect(path).toContain('M 20 10 L 20 20');
  });

  it('keeps only the outer edge of two touching squares', () => {
    const path = outlineSquares(new Set(['1,1', '2,1']), metrics);
    expect(path).toContain('M 0 0 L 20 0');
    expect(path).not.toContain('M 10 0 L 10 10');
  });

  it('starts the vertical edge below the header row', () => {
    const path = outlineSquares(new Set(['1,1']), {
      cellW: 33,
      cellH: 29,
      axis: 23,
      axisY: 30,
      minX: 1,
      maxX: 45,
      minY: 1,
      maxY: 40,
    });
    expect(path).toContain('M 23 30 L 56 30');
    expect(path).toContain('M 23 59 L 56 59');
  });
});
