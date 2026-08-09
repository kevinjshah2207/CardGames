import type { RoundEntry, RoundScore, Round } from './types';

export interface ScoringInput {
  entries: RoundEntry[];
  declarerId: string;
  previousCumulatives: Record<string, number>;
  lossMultiplier?: number;
  declareWinBonus?: boolean;
}

// Declarer with 0 can never lose; otherwise loses if any other player's total <= declarer's
export function isDeclarerWin(entries: RoundEntry[], declarerId: string): boolean {
  const declarerEntry = entries.find((e) => e.playerId === declarerId);
  if (!declarerEntry) throw new Error('Declarer not found in entries');
  const declarerTotal = declarerEntry.handTotal;
  return (
    declarerTotal === 0 ||
    entries
      .filter((e) => e.playerId !== declarerId)
      .every((e) => e.handTotal > declarerTotal)
  );
}

export function signed(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}

export function computeRoundScores(input: ScoringInput): RoundScore[] {
  const { entries, declarerId, previousCumulatives, lossMultiplier = 2, declareWinBonus } = input;

  const declarerEntry = entries.find((e) => e.playerId === declarerId);
  if (!declarerEntry) throw new Error('Declarer not found in entries');

  const declarerTotal = declarerEntry.handTotal;
  const otherEntries = entries.filter((e) => e.playerId !== declarerId);
  const otherTotals = otherEntries.map((e) => e.handTotal);

  const declarerWon = isDeclarerWin(entries, declarerId);

  const maxTotal = Math.max(...entries.map((e) => e.handTotal));

  // For non-declarers: the lowest total among non-declarers only
  const minOtherTotal = Math.min(...otherTotals);

  let declarerScore: number;
  if (!declarerWon) declarerScore = lossMultiplier * maxTotal;
  else if (declareWinBonus && declarerTotal > 0) declarerScore = -declarerTotal;
  else declarerScore = 0;

  const roundScores: RoundScore[] = entries.map((entry) => {
    let roundScore: number;

    if (entry.playerId === declarerId) {
      roundScore = declarerScore;
    } else if (declarerWon) {
      // When declarer wins, everyone else just pays their hand total
      roundScore = entry.handTotal;
    } else {
      // Declarer lost: non-declarers tied for lowest get 0
      roundScore = entry.handTotal === minOtherTotal ? 0 : entry.handTotal;
    }

    return {
      playerId: entry.playerId,
      roundScore,
      cumulativeScore: (previousCumulatives[entry.playerId] ?? 0) + roundScore,
    };
  });

  return roundScores;
}

export function recomputeRounds(
  rounds: Round[],
  players: { id: string; startingScore?: number }[],
  config: { lossMultiplier?: number; declareWinBonus?: boolean },
): Round[] {
  const cumulatives: Record<string, number> = {};
  for (const p of players) cumulatives[p.id] = p.startingScore ?? 0;

  return rounds.map((round) => {
    const scores = computeRoundScores({
      entries: round.entries,
      declarerId: round.declarerId,
      previousCumulatives: cumulatives,
      lossMultiplier: config.lossMultiplier,
      declareWinBonus: config.declareWinBonus,
    });
    for (const s of scores) cumulatives[s.playerId] = s.cumulativeScore;
    return { ...round, scores, declarerWon: isDeclarerWin(round.entries, round.declarerId) };
  });
}

export function getLeaderboard(
  players: { id: string; name: string; startingScore?: number }[],
  rounds: Round[]
): { playerId: string; name: string; total: number; rank: number }[] {
  const totals: Record<string, number> = {};
  players.forEach((p) => (totals[p.id] = p.startingScore ?? 0));

  for (const round of rounds) {
    for (const score of round.scores) {
      totals[score.playerId] = score.cumulativeScore;
    }
  }

  const sorted = players
    .map((p) => ({ playerId: p.id, name: p.name, total: totals[p.id] ?? 0 }))
    .sort((a, b) => a.total - b.total);

  return sorted.map((p, i) => ({ ...p, rank: i + 1 }));
}

export function getCumulatives(
  rounds: Round[],
  players: { id: string; startingScore?: number }[]
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const p of players) result[p.id] = p.startingScore ?? 0;
  for (const round of rounds) {
    for (const s of round.scores) result[s.playerId] = s.cumulativeScore;
  }
  return result;
}
