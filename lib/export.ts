import { Share, Platform } from 'react-native';
import type { Game } from './types';
import type { JudgementSession } from './judgement-types';
import type { TOSSession } from './three-of-spades-types';
import { getLeaderboard } from './scoring';
import { getJudgementLeaderboard } from './judgement-scoring';
import { getTOSLeaderboard, getDealerIndex } from './three-of-spades-scoring';
import { SUIT_LABEL } from './three-of-spades-types';
import { TRUMP_LABEL } from './judgement-types';

export async function exportText(title: string, content: string) {
  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  try {
    await Share.share({ title, message: content });
  } catch {
    // user cancelled
  }
}

const dateLabel = (ts: number) =>
  new Date(ts).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

const nameOf = (players: { id: string; name: string }[], id: string) =>
  players.find((p) => p.id === id)?.name ?? id;

export function formatDeclareExport(game: Game): string {
  const leaderboard = getLeaderboard(game.players, game.rounds);
  const lines = [`Declare · ${dateLabel(game.completedAt ?? game.createdAt)}`, ''];

  lines.push('Final Scores:');
  leaderboard.forEach((p) => lines.push(`${p.rank}. ${p.name} — ${p.total}`));

  if (game.rounds.length > 0) {
    lines.push('', 'Rounds:');
    game.rounds.forEach((round, i) => {
      const declarerScore = round.scores.find((s) => s.playerId === round.declarerId);
      const won = round.declarerWon ?? declarerScore?.roundScore === 0;
      const totals = round.scores
        .map((s) => `${nameOf(game.players, s.playerId)} ${s.roundScore}`)
        .join(' · ');
      lines.push(
        `R${i + 1}  Declarer: ${nameOf(game.players, round.declarerId)} (${won ? 'won' : 'lost'})   ${totals}`
      );
    });
  }

  return lines.join('\n');
}

export function formatJudgementExport(session: JudgementSession): string {
  const leaderboard = getJudgementLeaderboard(session.players, session.games);
  const lines = [`Judgement · ${dateLabel(session.completedAt ?? session.createdAt)}`, ''];

  lines.push('Final Scores:');
  leaderboard.forEach((p) => lines.push(`${p.rank}. ${p.name} — ${p.total}`));

  if (session.games.length > 0) {
    lines.push('', 'Games:');
    session.games.forEach((g) => {
      const rows = g.scores
        .map((s) => `${nameOf(session.players, s.playerId)} bid ${s.bid} got ${s.actual} (+${s.gameScore})`)
        .join(' · ');
      lines.push(`Game ${g.gameIndex + 1} · ${g.cardCount} cards · ${TRUMP_LABEL[g.trumpSuit]}   ${rows}`);
    });
  }

  return lines.join('\n');
}

export function formatTOSExport(session: TOSSession): string {
  const leaderboard = getTOSLeaderboard(session.players, session.games);
  const lines = [`Three of Spades · ${dateLabel(session.completedAt ?? session.createdAt)}`, ''];

  lines.push('Final Scores:');
  leaderboard.forEach((p) => lines.push(`${p.rank}. ${p.name} — ${p.total}`));

  if (session.games.length > 0) {
    lines.push('', 'Games:');
    session.games.forEach((g) => {
      const dealerId = g.dealerId
        ?? session.players[getDealerIndex(session.firstDealerIndex, g.gameIndex, session.players.length)]?.id;
      const dealer = nameOf(session.players, dealerId ?? '');
      const bidder = nameOf(session.players, g.bidderId);
      const partners = g.partnerPlayerIds.map((id) => nameOf(session.players, id)).join(', ');
      const won = g.biddingTeamPoints >= g.finalBid;
      lines.push(
        `Game ${g.gameIndex + 1} · ${SUIT_LABEL[g.trumpSuit]} · Dealer: ${dealer}   ` +
          `${bidder} bid ${g.finalBid}${partners ? ` (partner: ${partners})` : ''} · ` +
          `got ${g.biddingTeamPoints} pts (${won ? 'won' : 'lost'})`
      );
    });
  }

  return lines.join('\n');
}
