import { computeRoundScores, isDeclarerWin, recomputeRounds, getLeaderboard, signed } from '../scoring';
import type { Round, RoundEntry } from '../types';

const entries = (...pairs: [string, number][]): RoundEntry[] =>
  pairs.map(([playerId, handTotal]) => ({ playerId, handTotal }));

const scoreOf = (scores: { playerId: string; roundScore: number }[], id: string) =>
  scores.find((s) => s.playerId === id)!.roundScore;

const players = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

describe('isDeclarerWin', () => {
  it('wins on a strictly lowest total', () => {
    expect(isDeclarerWin(entries(['a', 5], ['b', 10], ['c', 12]), 'a')).toBe(true);
  });

  it('loses when another player ties the declarer', () => {
    expect(isDeclarerWin(entries(['a', 8], ['b', 8], ['c', 12]), 'a')).toBe(false);
  });

  it('loses when another player is lower', () => {
    expect(isDeclarerWin(entries(['a', 10], ['b', 8], ['c', 12]), 'a')).toBe(false);
  });

  it('always wins with a total of 0, even against another 0', () => {
    expect(isDeclarerWin(entries(['a', 0], ['b', 0], ['c', 12]), 'a')).toBe(true);
  });
});

describe('computeRoundScores — declarer wins', () => {
  const won = entries(['a', 5], ['b', 10], ['c', 12]);

  it('scores the declarer 0 under classic rules', () => {
    const s = computeRoundScores({ entries: won, declarerId: 'a', previousCumulatives: {} });
    expect(scoreOf(s, 'a')).toBe(0);
  });

  it('scores the declarer minus their hand total with the win bonus', () => {
    const s = computeRoundScores({
      entries: won, declarerId: 'a', previousCumulatives: {}, declareWinBonus: true,
    });
    expect(scoreOf(s, 'a')).toBe(-5);
  });

  it('makes everyone else pay their hand total either way', () => {
    const s = computeRoundScores({
      entries: won, declarerId: 'a', previousCumulatives: {}, declareWinBonus: true,
    });
    expect(scoreOf(s, 'b')).toBe(10);
    expect(scoreOf(s, 'c')).toBe(12);
  });

  it('gives no bonus for a winning 0 hand', () => {
    const s = computeRoundScores({
      entries: entries(['a', 0], ['b', 7]), declarerId: 'a',
      previousCumulatives: {}, declareWinBonus: true,
    });
    expect(scoreOf(s, 'a')).toBe(0);
  });
});

describe('computeRoundScores — declarer loses', () => {
  const lost = entries(['a', 10], ['b', 8], ['c', 20]);

  it('penalises the declarer by the multiplier × highest total', () => {
    const s = computeRoundScores({ entries: lost, declarerId: 'a', previousCumulatives: {} });
    expect(scoreOf(s, 'a')).toBe(40);
  });

  it('honours a custom loss multiplier', () => {
    const s = computeRoundScores({
      entries: lost, declarerId: 'a', previousCumulatives: {}, lossMultiplier: 3,
    });
    expect(scoreOf(s, 'a')).toBe(60);
  });

  it('ignores the win bonus when the declarer loses', () => {
    const s = computeRoundScores({
      entries: lost, declarerId: 'a', previousCumulatives: {}, declareWinBonus: true,
    });
    expect(scoreOf(s, 'a')).toBe(40);
  });

  it('zeroes the lowest non-declarer and charges the rest', () => {
    const s = computeRoundScores({ entries: lost, declarerId: 'a', previousCumulatives: {} });
    expect(scoreOf(s, 'b')).toBe(0);
    expect(scoreOf(s, 'c')).toBe(20);
  });

  it('zeroes every non-declarer tied for lowest', () => {
    const s = computeRoundScores({
      entries: entries(['a', 10], ['b', 8], ['c', 8]), declarerId: 'a', previousCumulatives: {},
    });
    expect(scoreOf(s, 'b')).toBe(0);
    expect(scoreOf(s, 'c')).toBe(0);
  });

  it('excludes the declarer from the lowest-total comparison', () => {
    const s = computeRoundScores({
      entries: entries(['a', 2], ['b', 2], ['c', 20]), declarerId: 'a', previousCumulatives: {},
    });
    expect(scoreOf(s, 'a')).toBe(40);
    expect(scoreOf(s, 'b')).toBe(0);
  });
});

describe('computeRoundScores — cumulatives', () => {
  it('adds the round score onto the previous cumulative', () => {
    const s = computeRoundScores({
      entries: entries(['a', 5], ['b', 10]),
      declarerId: 'a',
      previousCumulatives: { a: 30, b: 12 },
      declareWinBonus: true,
    });
    expect(s.find((x) => x.playerId === 'a')!.cumulativeScore).toBe(25);
    expect(s.find((x) => x.playerId === 'b')!.cumulativeScore).toBe(22);
  });
});

describe('recomputeRounds', () => {
  const build = (declareWinBonus?: boolean): Round[] => {
    const raw: Round[] = [
      { id: 'r1', declarerId: 'a', entries: entries(['a', 5], ['b', 10], ['c', 12]), scores: [] },
      { id: 'r2', declarerId: 'b', entries: entries(['a', 9], ['b', 3], ['c', 15]), scores: [] },
      { id: 'r3', declarerId: 'c', entries: entries(['a', 4], ['b', 6], ['c', 20]), scores: [] },
    ];
    return recomputeRounds(raw, players, { declareWinBonus });
  };

  it('chains cumulatives across rounds', () => {
    const rounds = build();
    // r1 a declares and wins: a 0, b 10, c 12
    // r2 b declares and wins: a 9, b 0, c 15
    // r3 c declares with 20 and loses: c 2*20=40, lowest non-declarer a gets 0, b 6
    expect(rounds[2].scores.find((s) => s.playerId === 'a')!.cumulativeScore).toBe(9);
    expect(rounds[2].scores.find((s) => s.playerId === 'b')!.cumulativeScore).toBe(16);
    expect(rounds[2].scores.find((s) => s.playerId === 'c')!.cumulativeScore).toBe(67);
  });

  it('applies the win bonus to every round it recomputes', () => {
    const rounds = build(true);
    expect(rounds[0].scores.find((s) => s.playerId === 'a')!.roundScore).toBe(-5);
    expect(rounds[1].scores.find((s) => s.playerId === 'b')!.roundScore).toBe(-3);
    expect(rounds[2].scores.find((s) => s.playerId === 'a')!.cumulativeScore).toBe(4);
  });

  it('stamps declarerWon on every round', () => {
    expect(build().map((r) => r.declarerWon)).toEqual([true, true, false]);
  });

  it('seeds from starting scores', () => {
    const rounds = recomputeRounds(
      [{ id: 'r1', declarerId: 'a', entries: entries(['a', 5], ['b', 10]), scores: [] }],
      [{ id: 'a', startingScore: 100 }, { id: 'b', startingScore: -20 }],
      {},
    );
    expect(rounds[0].scores.find((s) => s.playerId === 'a')!.cumulativeScore).toBe(100);
    expect(rounds[0].scores.find((s) => s.playerId === 'b')!.cumulativeScore).toBe(-10);
  });

  it('shifts later rounds when an earlier round is edited', () => {
    const original = build();
    const edited = original.map((r) =>
      r.id === 'r1' ? { ...r, entries: entries(['a', 30], ['b', 10], ['c', 12]) } : r
    );
    const rounds = recomputeRounds(edited, players, {});
    // a now loses r1: 2 * 30 = 60, b is lowest non-declarer so 0, c pays 12
    expect(rounds[0].scores.find((s) => s.playerId === 'a')!.roundScore).toBe(60);
    expect(rounds[0].declarerWon).toBe(false);
    expect(rounds[2].scores.find((s) => s.playerId === 'a')!.cumulativeScore).toBe(69);
  });

  it('drops a deleted round from the chain', () => {
    const rounds = recomputeRounds(build().filter((r) => r.id !== 'r2'), players, {});
    expect(rounds).toHaveLength(2);
    expect(rounds[1].scores.find((s) => s.playerId === 'c')!.cumulativeScore).toBe(52);
  });

  it('returns an empty chain for no rounds', () => {
    expect(recomputeRounds([], players, {})).toEqual([]);
  });
});

describe('getLeaderboard', () => {
  it('ranks the lowest cumulative total first, negatives included', () => {
    const rounds = recomputeRounds(
      [{ id: 'r1', declarerId: 'a', entries: entries(['a', 5], ['b', 10], ['c', 12]), scores: [] }],
      players,
      { declareWinBonus: true },
    );
    const lb = getLeaderboard([
      { id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' },
    ], rounds);
    expect(lb.map((e) => e.name)).toEqual(['A', 'B', 'C']);
    expect(lb[0].total).toBe(-5);
  });
});

describe('signed', () => {
  it('prefixes non-negative numbers with +', () => {
    expect(signed(0)).toBe('+0');
    expect(signed(12)).toBe('+12');
  });

  it('leaves the minus sign on negative numbers', () => {
    expect(signed(-5)).toBe('-5');
  });
});
