import type { ThemeColors } from './theme';

export type TrumpSuit = 'spades' | 'diamonds' | 'clubs' | 'hearts' | 'none';

export const TRUMP_ORDER: TrumpSuit[] = ['spades', 'diamonds', 'clubs', 'hearts', 'none'];

export const TRUMP_LABEL: Record<TrumpSuit, string> = {
  spades: '♠ Spades',
  diamonds: '♦ Diamonds',
  clubs: '♣ Clubs',
  hearts: '♥ Hearts',
  none: 'No Trump',
};

export function getTrumpColor(suit: TrumpSuit, colors: ThemeColors): string {
  if (suit === 'diamonds' || suit === 'hearts') return colors.danger;
  if (suit === 'none') return colors.textSecondary;
  return colors.textPrimary;
}

export interface JudgementPlayer {
  id: string;
  name: string;
  active?: boolean;
  startingScore?: number;
}

export interface JudgementBid {
  playerId: string;
  bid: number;
}

export interface JudgementHands {
  playerId: string;
  hands: number;
}

export interface JudgementScore {
  playerId: string;
  bid: number;
  actual: number;
  gameScore: number;
  cumulativeScore: number;
}

export interface JudgementGame {
  gameIndex: number;
  cardCount: number;
  trumpSuit: TrumpSuit;
  dealerIndex: number;
  dealerId?: string;
  bids: JudgementBid[];
  handsWon: JudgementHands[];
  scores: JudgementScore[];
}

export interface JudgementSession {
  id: string;
  players: JudgementPlayer[];
  startFromMax: boolean;
  maxCards: number;
  firstDealerIndex: number;
  firstDealerId?: string;
  games: JudgementGame[];
  status: 'active' | 'completed';
  createdAt: number;
  completedAt?: number;
  exactBidBonus?: number;
}
