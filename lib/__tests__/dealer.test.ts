import { getDealerId, getBidOrderIds, reorderSeats } from '../dealer';

const seats = [
  { id: 'a' },
  { id: 'b' },
  { id: 'c' },
  { id: 'd' },
];

describe('getDealerId', () => {
  it('starts at the chosen first dealer', () => {
    expect(getDealerId(seats, 'b', 1, 0)).toBe('b');
  });

  it('advances one seat per game and wraps around', () => {
    expect(getDealerId(seats, 'b', 1, 1)).toBe('c');
    expect(getDealerId(seats, 'b', 1, 2)).toBe('d');
    expect(getDealerId(seats, 'b', 1, 3)).toBe('a');
    expect(getDealerId(seats, 'b', 1, 4)).toBe('b');
  });

  it('falls back to the legacy index when no dealer id is stored', () => {
    expect(getDealerId(seats, undefined, 2, 0)).toBe('c');
  });

  it('skips removed players', () => {
    const withRemoved = [{ id: 'a' }, { id: 'b', active: false }, { id: 'c' }];
    expect(getDealerId(withRemoved, 'a', 0, 1)).toBe('c');
    expect(getDealerId(withRemoved, 'a', 0, 2)).toBe('a');
  });

  it('keeps rotating when the first dealer has left', () => {
    const withRemoved = [{ id: 'a', active: false }, { id: 'b' }, { id: 'c' }];
    expect(getDealerId(withRemoved, 'a', 0, 0)).toBe('b');
  });

  it('is undefined when nobody is left', () => {
    expect(getDealerId([{ id: 'a', active: false }], 'a', 0, 0)).toBeUndefined();
  });

  it('is unaffected by reordering the seats around the dealer', () => {
    const moved = reorderSeats(seats, 'd', 'up');
    expect(getDealerId(moved, 'b', 1, 0)).toBe('b');
  });
});

describe('getBidOrderIds', () => {
  it('starts to the dealer’s left and ends on the dealer', () => {
    expect(getBidOrderIds(seats, 'b')).toEqual(['c', 'd', 'a', 'b']);
  });

  it('leaves out removed players', () => {
    const withRemoved = [{ id: 'a' }, { id: 'b' }, { id: 'c', active: false }, { id: 'd' }];
    expect(getBidOrderIds(withRemoved, 'b')).toEqual(['d', 'a', 'b']);
  });

  it('falls back to seat order for an unknown dealer', () => {
    expect(getBidOrderIds(seats, undefined)).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('reorderSeats', () => {
  it('swaps a player with the one above', () => {
    expect(reorderSeats(seats, 'c', 'up').map((p) => p.id)).toEqual(['a', 'c', 'b', 'd']);
  });

  it('swaps a player with the one below', () => {
    expect(reorderSeats(seats, 'a', 'down').map((p) => p.id)).toEqual(['b', 'a', 'c', 'd']);
  });

  it('does nothing at the ends', () => {
    expect(reorderSeats(seats, 'a', 'up')).toBe(seats);
    expect(reorderSeats(seats, 'd', 'down')).toBe(seats);
  });

  it('skips over removed players so the visible order actually changes', () => {
    const withRemoved = [{ id: 'a' }, { id: 'x', active: false }, { id: 'b' }];
    expect(reorderSeats(withRemoved, 'b', 'up').map((p) => p.id)).toEqual(['b', 'x', 'a']);
  });

  it('does nothing when only removed players sit beyond the edge', () => {
    const withRemoved = [{ id: 'x', active: false }, { id: 'a' }];
    expect(reorderSeats(withRemoved, 'a', 'up')).toBe(withRemoved);
  });

  it('ignores an unknown player', () => {
    expect(reorderSeats(seats, 'zzz', 'up')).toBe(seats);
  });
});
