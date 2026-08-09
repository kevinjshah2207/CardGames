interface Seat {
  id: string;
  active?: boolean;
}

// firstDealerIndex is legacy: it indexed the full player list as it stood at creation,
// so it only survives as a fallback for sessions saved before firstDealerId existed.
export function getDealerId(
  players: Seat[],
  firstDealerId: string | undefined,
  firstDealerIndex: number,
  gamesPlayed: number,
): string | undefined {
  const seats = players.filter((p) => p.active !== false);
  if (seats.length === 0) return undefined;

  let anchor = firstDealerId ? seats.findIndex((p) => p.id === firstDealerId) : -1;
  if (anchor < 0) anchor = firstDealerIndex % seats.length;

  return seats[(anchor + gamesPlayed) % seats.length].id;
}

// Swaps with the nearest active neighbour so that removed players sitting in
// between never absorb a move that the seating list shows as a no-op.
export function reorderSeats<T extends Seat>(
  players: T[],
  playerId: string,
  direction: 'up' | 'down',
): T[] {
  const from = players.findIndex((p) => p.id === playerId);
  if (from < 0) return players;

  const step = direction === 'up' ? -1 : 1;
  let to = from + step;
  while (to >= 0 && to < players.length && players[to].active === false) to += step;
  if (to < 0 || to >= players.length) return players;

  const next = [...players];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export function getBidOrderIds(players: Seat[], dealerId: string | undefined): string[] {
  const seats = players.filter((p) => p.active !== false);
  const dealerAt = seats.findIndex((p) => p.id === dealerId);
  if (dealerAt < 0) return seats.map((p) => p.id);
  return seats.map((_, i) => seats[(dealerAt + 1 + i) % seats.length].id);
}
