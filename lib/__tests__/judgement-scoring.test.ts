import {
  computeJudgementScores, recomputeJudgementGames, getJudgementCumulatives,
  getGameSequence, getForbiddenBid,
} from '../judgement-scoring';
import type { JudgementGame, JudgementPlayer } from '../judgement-types';

const players: JudgementPlayer[] = [
  { id: 'a', name: 'A' },
  { id: 'b', name: 'B' },
];

const game = (
  gameIndex: number,
  cardCount: number,
  rows: [string, number, number][],
): JudgementGame => ({
  gameIndex,
  cardCount,
  trumpSuit: 'spades',
  dealerIndex: 0,
  bids: rows.map(([playerId, bid]) => ({ playerId, bid })),
  handsWon: rows.map(([playerId, , hands]) => ({ playerId, hands })),
  scores: [],
});

const cumOf = (g: JudgementGame, id: string) =>
  g.scores.find((s) => s.playerId === id)!.cumulativeScore;

describe('computeJudgementScores', () => {
  it('pays bid plus bonus for an exact call', () => {
    const s = computeJudgementScores([{ playerId: 'a', bid: 3 }], [{ playerId: 'a', hands: 3 }], {});
    expect(s[0].gameScore).toBe(13);
  });

  it('pays nothing when the call is missed', () => {
    const s = computeJudgementScores([{ playerId: 'a', bid: 3 }], [{ playerId: 'a', hands: 2 }], {});
    expect(s[0].gameScore).toBe(0);
  });

  it('scores an exact zero call as the bonus alone', () => {
    const s = computeJudgementScores([{ playerId: 'a', bid: 0 }], [{ playerId: 'a', hands: 0 }], {});
    expect(s[0].gameScore).toBe(10);
  });

  it('honours a custom exact-bid bonus', () => {
    const s = computeJudgementScores(
      [{ playerId: 'a', bid: 3 }], [{ playerId: 'a', hands: 3 }], {}, 20
    );
    expect(s[0].gameScore).toBe(23);
  });

  it('treats a missing hands entry as zero hands won', () => {
    const s = computeJudgementScores([{ playerId: 'a', bid: 1 }], [], {});
    expect(s[0].actual).toBe(0);
    expect(s[0].gameScore).toBe(0);
  });
});

describe('recomputeJudgementGames', () => {
  const games = [
    game(0, 5, [['a', 3, 3], ['b', 2, 1]]),
    game(1, 4, [['a', 1, 0], ['b', 3, 3]]),
    game(2, 3, [['a', 2, 2], ['b', 1, 1]]),
  ];

  it('chains cumulatives across games', () => {
    const out = recomputeJudgementGames(games, players);
    expect(cumOf(out[0], 'a')).toBe(13);
    expect(cumOf(out[1], 'a')).toBe(13);
    expect(cumOf(out[2], 'a')).toBe(25);
    expect(cumOf(out[2], 'b')).toBe(24);
  });

  it('shifts later games when an earlier game is edited', () => {
    const edited = games.map((g) =>
      g.gameIndex === 0 ? game(0, 5, [['a', 3, 2], ['b', 2, 1]]) : g
    );
    const out = recomputeJudgementGames(edited, players);
    expect(cumOf(out[0], 'a')).toBe(0);
    expect(cumOf(out[2], 'a')).toBe(12);
  });

  it('drops a removed game from the chain', () => {
    const out = recomputeJudgementGames(games.slice(0, -1), players);
    expect(out).toHaveLength(2);
    expect(cumOf(out[1], 'a')).toBe(13);
  });

  it('seeds from starting scores', () => {
    const out = recomputeJudgementGames(games.slice(0, 1), [
      { id: 'a', name: 'A', startingScore: 50 },
      { id: 'b', name: 'B' },
    ]);
    expect(cumOf(out[0], 'a')).toBe(63);
  });

  it('applies a custom bonus to every game', () => {
    const out = recomputeJudgementGames(games, players, 0);
    expect(cumOf(out[2], 'a')).toBe(5);
  });
});

describe('getJudgementCumulatives', () => {
  it('reads through to the last game each player appears in', () => {
    const out = recomputeJudgementGames([game(0, 5, [['a', 3, 3], ['b', 2, 1]])], players);
    expect(getJudgementCumulatives(out, players)).toEqual({ a: 13, b: 0 });
  });
});

describe('getGameSequence', () => {
  it('counts down from the max when starting high', () => {
    expect(getGameSequence(true, 5)).toEqual([5, 4, 3, 2, 1]);
  });

  it('runs up and back down when starting low', () => {
    expect(getGameSequence(false, 4)).toEqual([1, 2, 3, 4, 3, 2, 1]);
  });
});

describe('getForbiddenBid', () => {
  it('is the bid that would make the total match the card count', () => {
    expect(getForbiddenBid([2, 1], 5)).toBe(2);
  });
});
