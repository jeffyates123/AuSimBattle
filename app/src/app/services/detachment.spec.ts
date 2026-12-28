import { describe, expect, it } from 'vitest';
import { followSquare } from './detachment';

describe('detachment', () => {
  it('puts Army A followers in front toward higher rows, left toward higher x', () => {
    const leader = { x: 20, y: 8 };
    expect(followSquare(leader, 41, 'A')).toEqual({ x: 20, y: 9 });
    expect(followSquare(leader, 55, 'A')).toEqual({ x: 20, y: 7 });
    expect(followSquare(leader, 47, 'A')).toEqual({ x: 21, y: 8 });
    expect(followSquare(leader, 43, 'A')).toEqual({ x: 19, y: 8 });
  });

  it('puts Army B followers in front toward lower rows', () => {
    expect(followSquare({ x: 20, y: 33 }, 41, 'B')).toEqual({ x: 20, y: 32 });
    expect(followSquare({ x: 20, y: 33 }, 55, 'B')).toEqual({ x: 20, y: 34 });
  });
});
