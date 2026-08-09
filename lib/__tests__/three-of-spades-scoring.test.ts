import {
  computeTOSScores, recomputeTOSGames, getTOSCumulatives, getTOSLeaderboard,
  getBiddingTeamSize, getPartnersNeeded,
} from '../three-of-spades-scoring';
import type { TOSGame, TOSPlayer } from '../three-of-spades-types';

const players: TOSPlayer[] = [
  { id: 'a', name: 'A' },
  { id: 'b', name: 'B' },
  { id: 'c', name: 'C' },
  { id: 'd', name: 'D' },
];

const game = (
  gameIndex: number,
  bidderId: string,
  partnerPlayerIds: string[],
  finalBid: number,
  biddingTeamPoints: number,
  roster: TOSPlayer[] = players,
): TOSGame => ({
  gameIndex,
  dealerIndex: 0,
  bidderId,
  finalBid,
  trumpSuit: 'spades',
  partnerCards: [],
  partnerPlayerIds,
  biddingTeamPoints,
  scores: roster.map((p) => ({ playerId: p.id, gameScore: 0, cumulativeScore: 0 })),
});

const scoreOf = (g: TOSGame, id: string) => g.scores.find((s) => s.playerId === id)!.gameScore;
const cumOf = (g: TOSGame, id: string) => g.scores.find((s) => s.playerId === id)!.cumulativeScore;

describe('computeTOSScores', () => {
  it('pays the bidder double the bid on a make', () => {
    const s = computeTOSScores(players, 'a', ['b'], 150, 160, {});
    expect(s.find((x) => x.playerId === 'a')!.gameScore).toBe(300);
  });

  it('pays the partner the bid on a make', () => {
    const s = computeTOSScores(players, 'a', ['b'], 150, 160, {});
    expect(s.find((x) => x.playerId === 'b')!.gameScore).toBe(150);
  });

  it('charges the bidding team the same amounts on a set', () => {
    const s = computeTOSScores(players, 'a', ['b'], 150, 140, {});
    expect(s.find((x) => x.playerId === 'a')!.gameScore).toBe(-300);
    expect(s.find((x) => x.playerId === 'b')!.gameScore).toBe(-150);
  });

  it('treats exactly meeting the bid as a make', () => {
    const s = computeTOSScores(players, 'a', [], 150, 150, {});
    expect(s.find((x) => x.playerId === 'a')!.gameScore).toBe(300);
  });

  it('leaves defenders on zero', () => {
    const s = computeTOSScores(players, 'a', ['b'], 150, 160, {});
    expect(s.find((x) => x.playerId === 'c')!.gameScore).toBe(0);
    expect(s.find((x) => x.playerId === 'd')!.gameScore).toBe(0);
  });
});

describe('recomputeTOSGames', () => {
  const games = [
    game(0, 'a', ['b'], 150, 160),
    game(1, 'c', ['d'], 130, 100),
    game(2, 'b', ['a'], 140, 200),
  ];

  it('chains cumulatives across games', () => {
    const out = recomputeTOSGames(games, players);
    expect(cumOf(out[2], 'a')).toBe(440);
    expect(cumOf(out[2], 'b')).toBe(430);
    expect(cumOf(out[2], 'c')).toBe(-260);
    expect(cumOf(out[2], 'd')).toBe(-130);
  });

  it('shifts later games when an earlier game is edited', () => {
    const edited = games.map((g) => (g.gameIndex === 0 ? { ...g, biddingTeamPoints: 100 } : g));
    const out = recomputeTOSGames(edited, players);
    expect(scoreOf(out[0], 'a')).toBe(-300);
    expect(cumOf(out[2], 'a')).toBe(-160);
  });

  it('renumbers gameIndex after a deletion', () => {
    const out = recomputeTOSGames(games.filter((g) => g.gameIndex !== 1), players);
    expect(out.map((g) => g.gameIndex)).toEqual([0, 1]);
    expect(cumOf(out[1], 'c')).toBe(0);
  });

  it('only scores the players who were in that game', () => {
    const late = [...players, { id: 'e', name: 'E' }];
    const out = recomputeTOSGames([game(0, 'a', ['b'], 150, 160)], late);
    expect(out[0].scores.map((s) => s.playerId)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('carries a late joiner starting score through to the leaderboard', () => {
    const late = [...players, { id: 'e', name: 'E', startingScore: 75 }];
    const out = recomputeTOSGames([game(0, 'a', ['b'], 150, 160)], late);
    expect(getTOSCumulatives(out, late).e).toBe(75);
  });

  it('seeds from starting scores', () => {
    const out = recomputeTOSGames([game(0, 'a', ['b'], 150, 160)], [
      { id: 'a', name: 'A', startingScore: 100 },
      { id: 'b', name: 'B' },
      { id: 'c', name: 'C' },
      { id: 'd', name: 'D' },
    ]);
    expect(cumOf(out[0], 'a')).toBe(400);
  });

  it('returns an empty chain for no games', () => {
    expect(recomputeTOSGames([], players)).toEqual([]);
  });
});

describe('getTOSLeaderboard', () => {
  it('ranks the highest total first', () => {
    const out = recomputeTOSGames([game(0, 'a', ['b'], 150, 160)], players);
    const lb = getTOSLeaderboard(players, out);
    expect(lb.map((e) => e.name)).toEqual(['A', 'B', 'C', 'D']);
    expect(lb[0].total).toBe(300);
  });

  it('shares a rank between tied players', () => {
    const out = recomputeTOSGames([game(0, 'a', ['b'], 150, 160)], players);
    const lb = getTOSLeaderboard(players, out);
    expect(lb[2].rank).toBe(3);
    expect(lb[3].rank).toBe(3);
  });
});

describe('team sizing', () => {
  it('grows the bidding team with the table size', () => {
    expect([4, 5, 6, 7, 8].map(getBiddingTeamSize)).toEqual([1, 2, 2, 3, 3]);
  });

  it('needs one fewer partner than the team size', () => {
    expect([4, 5, 6, 7, 8].map(getPartnersNeeded)).toEqual([0, 1, 1, 2, 2]);
  });
});
