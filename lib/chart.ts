import type { ScoreSeries } from '@/components/ScoreChart';

// Index 0 is the score before any round was played; index i is the total after
// round i. Players who joined late stay null until the round they first scored in.
export function buildScoreSeries(
  players: { id: string; name: string; startingScore?: number }[],
  rounds: { scores: { playerId: string; cumulativeScore: number }[] }[],
): ScoreSeries[] {
  return players.map((p) => {
    const firstIdx = rounds.findIndex((r) => r.scores.some((s) => s.playerId === p.id));
    const values: (number | null)[] = [];
    let running = p.startingScore ?? 0;

    for (let i = 0; i <= rounds.length; i++) {
      if (i > 0) {
        const score = rounds[i - 1].scores.find((s) => s.playerId === p.id);
        if (score) running = score.cumulativeScore;
      }
      values.push(firstIdx === -1 || i >= firstIdx ? running : null);
    }

    return { playerId: p.id, name: p.name, values };
  });
}
