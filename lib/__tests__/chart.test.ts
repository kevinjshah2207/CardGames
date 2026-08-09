import { buildScoreSeries } from '../chart';

const round = (...pairs: [string, number][]) => ({
  scores: pairs.map(([playerId, cumulativeScore]) => ({ playerId, cumulativeScore })),
});

describe('buildScoreSeries', () => {
  const players = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];

  it('starts at zero and tracks each round', () => {
    const s = buildScoreSeries(players, [round(['a', 5], ['b', 10]), round(['a', 12], ['b', 10])]);
    expect(s[0].values).toEqual([0, 5, 12]);
    expect(s[1].values).toEqual([0, 10, 10]);
  });

  it('starts from a starting score', () => {
    const s = buildScoreSeries([{ id: 'a', name: 'A', startingScore: 50 }], [round(['a', 55])]);
    expect(s[0].values).toEqual([50, 55]);
  });

  it('tracks negative totals', () => {
    const s = buildScoreSeries([{ id: 'a', name: 'A' }], [round(['a', -5]), round(['a', -12])]);
    expect(s[0].values).toEqual([0, -5, -12]);
  });

  it('holds the last total for a player who sat a round out', () => {
    const s = buildScoreSeries(players, [round(['a', 5], ['b', 10]), round(['a', 12])]);
    expect(s[1].values).toEqual([0, 10, 10]);
  });

  it('leaves a late joiner null until they first played', () => {
    const s = buildScoreSeries(players, [round(['a', 5]), round(['a', 12], ['b', 7])]);
    expect(s[1].values).toEqual([null, 0, 7]);
  });

  it('gives a player who never played a flat line', () => {
    const s = buildScoreSeries(players, [round(['a', 5])]);
    expect(s[1].values).toEqual([0, 0]);
  });

  it('returns a single point when no rounds have been played', () => {
    expect(buildScoreSeries(players, [])[0].values).toEqual([0]);
  });
});
